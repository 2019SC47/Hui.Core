Ext.define('Hui.util.Api', {
    singleton: true,

    requires: ['Hui.util.Session'],

    // 由 Application 注入，会话失效时退回登录视图
    onUnauthorized: Ext.emptyFn,

    // 免鉴权端点：登录两步、刷新、公开配置与多语言下发
    anonymousRe: /(internal\/auth|auth\/login|auth\/refresh|config\/public|i18n\/)/,

    absUrl: function (path) {
        return window.AppConfig.auth.baseUrl + path;
    },

    // Core 的 ERP 大屏挂在 api/v2，而 baseUrl 固定带 /api/v1/；
    // 给完整地址时不再拼前缀，避免拼出 /api/v1/v2/... 这种没人发布的路径。
    v2Url: function (path) {
        return window.AppConfig.auth.baseUrl.replace(/v1\/$/, 'v2/') + path;
    },

    resolveUrl: function (url) {
        return /^https?:\/\//.test(url) ? url : window.AppConfig.auth.baseUrl + url;
    },

    /**
     * 给 Ext.Ajax 挂全局钩子，让官方 store proxy 与 Hui.util.Api 共用同一套鉴权语义：
     * 请求带 Bearer，401 直接判定会话失效。刷新续期只对 Hui.util.Api 的调用链生效，
     * 列表加载途中遇到过期就退回登录，用户重登后条件仍在，不做静默重放。
     */
    attachAjaxHook: function () {
        var me = this;

        Ext.Ajax.on('beforerequest', function (conn, options) {
            var token = Hui.util.Session.getAccessToken();

            if (token && !me.anonymousRe.test(options.url || '')) {
                options.headers = Ext.apply({}, options.headers);
                options.headers.Authorization = 'Bearer ' + token;
            }
        }, me);

        Ext.Ajax.on('requestexception', function (conn, response, options) {
            if (response.status === 401 && !me.anonymousRe.test(options.url || '')) {
                me.expireSession();
            }
        }, me);
    },

    // Core 下发的过期时间是绝对值；没有值就当已过期，宁可多续一次也不带旧 Token 去撞 401。
    // Core 已把未认证拆成 401（InternalPlatformMiddleware），403 是"已登录但无内部权限"，保留页面不跳登录。
    isExpired: function () {
        var expiresAt = Number(sessionStorage.getItem(Hui.util.Session.keys.expiresAt));

        return !expiresAt || Date.now() >= expiresAt;
    },

    /**
     * 唯一请求出口，返回 Promise。
     * options: { url, method, data, noAuth }，url 为 internal/auth/login 这类相对路径；
     * noAuth 用于登录/刷新：不带 token，401 也不触发刷新链路。
     * 失败统一 reject { status, title, traceId }，title 缺省时由调用方按 status 兜底。
     */
    request: function (options) {
        var me = this;

        if (window.AppConfig.auth.mode === 'mock') {
            return this.mockRequest(options);
        }
        // 本地已知过期就不拿旧 Token 去撞一次 403，直接续期后续发
        if (!options.noAuth && !me.anonymousRe.test(options.url) && me.isExpired()) {
            return me.refresh().then(function () {
                return me.send(options);
            }).catch(function () {
                me.expireSession();
                throw { status: 401, title: '登录状态已失效，请重新登录。', traceId: null };
            });
        }

        return this.send(options).catch(function (error) {
            if (error.status !== 401 || options.noAuth) {
                throw error;
            }
            return me.refresh().then(function () {
                return me.send(options);
            }).catch(function () {
                me.expireSession();
                throw error;
            });
        });
    },

    // 文件流共用续期锁；仅允许业务明确声明可安全重放的导出读操作重试一次。
    download: function (options) {
        var me = this;
        if (window.AppConfig.auth.mode === 'mock') {
            return Promise.reject({status: 400, title: '演示模式不支持文件导出，请连接真实服务。'});
        }
        function renew() {
            return me.refresh().catch(function (error) {
                me.expireSession();
                throw {status: 401, title: '登录状态已失效，请重新登录。', traceId: error.traceId};
            });
        }
        function sendFile() {
            return me.sendFile(options);
        }
        var start = me.isExpired() ? renew() : Promise.resolve();
        return start.then(function () {
            return sendFile().catch(function (error) {
                if (error.status !== 401) {
                    throw error;
                }
                if (!options.safeToReplay) {
                    me.expireSession();
                    throw error;
                }
                return renew().then(sendFile).catch(function (retryError) {
                    if (retryError.status === 401) {
                        me.expireSession();
                    }
                    throw retryError;
                });
            });
        });
    },

    sendFile: function (options) {
        var me = this, token = Hui.util.Session.getAccessToken(),
            headers = {'Content-Type': 'application/json', Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
        if (options.isCurrent && !options.isCurrent()) {
            return Promise.reject({name: 'AbortError'});
        }
        if (token) {
            headers.Authorization = 'Bearer ' + token;
        }
        return window.fetch(me.absUrl(options.url), {
            method: options.method || 'GET', headers: headers,
            body: options.data ? JSON.stringify(options.data) : undefined,
            signal: options.signal
        }).then(function (response) {
            var contentType = response.headers.get('content-type') || '';
            if (!response.ok || /json/i.test(contentType)) {
                return response.text().then(function (text) {
                    throw me.buildError({
                        status: response.status, responseText: text,
                        getResponseHeader: function (key) {return response.headers.get(key);}
                    });
                });
            }
            if (contentType.split(';')[0].trim().toLowerCase() !==
                    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
                throw {status: response.status, title: '服务端没有返回 Excel 文件，请稍后重试。'};
            }
            return response.blob().then(function (blob) {
                if ((options.signal && options.signal.aborted) ||
                        (options.isCurrent && !options.isCurrent())) {
                    throw {name: 'AbortError'};
                }
                var disposition = response.headers.get('content-disposition') || '',
                    encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition),
                    ordinary = /filename="([^"]+)"|filename=([^;]+)/i.exec(disposition),
                    fileName = options.fileName || 'export.xlsx';
                if (encoded) {
                    try {fileName = decodeURIComponent(encoded[1]);} catch (error) { /* 使用默认文件名 */ }
                } else if (ordinary) {
                    fileName = ordinary[1] || ordinary[2];
                }
                fileName = fileName.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || 'export.xlsx';
                var objectUrl, link;
                try {
                    objectUrl = window.URL.createObjectURL(blob);
                    link = document.createElement('a');
                    link.href = objectUrl;
                    link.download = fileName;
                    document.body.appendChild(link);
                    link.click();
                } finally {
                    if (link && link.parentNode) {
                        link.parentNode.removeChild(link);
                    }
                    if (objectUrl) {
                        // 下载导航消费 Blob 需要一个事件循环，避免立即释放令浏览器拿到失效链接。
                        window.setTimeout(function () {window.URL.revokeObjectURL(objectUrl);}, 1000);
                    }
                }
                return {fileName: fileName};
            });
        });
    },

    send: function (options) {
        var me = this;

        return new Ext.Promise(function (resolve, reject) {
            var headers = { 'Content-Type': 'application/json' };
            var token = Hui.util.Session.getAccessToken();
            if (token && !options.noAuth) {
                headers.Authorization = 'Bearer ' + token;
            }

            Ext.Ajax.request({
                url: me.resolveUrl(options.url),
                method: options.method || 'GET',
                headers: headers,
                jsonData: options.data,
                success: function (response) {
                    var body = response.responseText ? Ext.decode(response.responseText) : null;
                    if (body && body.success !== undefined && body.code !== undefined && body.hasOwnProperty('data')) {
                        resolve(body.data);
                        return;
                    }
                    resolve(body);
                },
                failure: function (response) {
                    reject(me.buildError(response));
                }
            });
        });
    },

    // Access Token 过期时用 Refresh Token 换新令牌对（Core: POST auth/refresh）
    // 全局只允许一次刷新在途：Core 的 Refresh Token 是一次性轮换的，两个 401 各自刷新时后一发
    // 带的是刚被作废的旧票据，会把其余在途请求连锁判成会话过期
    refresh: function () {
        var me = this,
            refreshToken = Hui.util.Session.getRefreshToken();

        if (!refreshToken) {
            return new Ext.Promise(function (resolve, reject) {
                reject({ status: 401, title: '登录状态已失效', traceId: null });
            });
        }
        if (me._refreshing) {
            return me._refreshing;
        }

        me._refreshing = me.send({
            url: 'auth/refresh',
            method: 'POST',
            noAuth: true,
            data: { refreshToken: refreshToken }
        }).then(function (token) {
            me._refreshing = null;
            Hui.util.Session.saveTokens(token);
        }, function (error) {
            me._refreshing = null;
            throw error;
        });

        return me._refreshing;
    },

    expireSession: function () {
        // 静默换视图会让人以为页面坏了；多个在途请求同时判过期时只有第一个还能读到 Token
        if (Hui.util.Session.getAccessToken()) {
            Ext.toast('登录状态已失效，请重新登录。');
        }
        Hui.util.Session.clear();
        this.onUnauthorized();
    },

    // Core 的 API 约定：业务 JSON 统一 success/msg/code/data，响应头带 X-Trace-Id
    // 入参可以是 Ajax 响应，也可以是 proxy 回调里的 operation：Ext 只在成功分支写 operation 的
    // response，4xx/5xx 时那份响应挂在 getError().response 上，所以取响应要过这一道归一。
    buildError: function (source) {
        var failure = source && source.getResponse ? source.getError() : null,
            response = source && source.getResponse ? (source.getResponse() || (failure && failure.response)) : source,
            error = {
                status: response ? response.status : 0,
                title: null,
                traceId: response && response.getResponseHeader ? response.getResponseHeader('x-trace-id') : null
            },
            body;

        if (!response) {
            return error;
        }

        try {
            // proxy 交回的失败响应只有已解析的 responseJson（实测无 responseText），自己发的请求才有 responseText
            body = response.responseText ? Ext.decode(response.responseText) : response.responseJson;
            error.title = body.msg || body.title || body.detail || null;
        } catch (e) {
            // 登录失败等场景 Core 返回空 body，保留默认描述由调用方兜底
        }

        return error;
    },

    // mock 与 Core 内部两步登录契约同形态。场景：hui/123456 两个组织；only/123456 单组织；
    // nomap/123456 无员工身份（业务异常）；密码 401 模拟会话过期；其余按 401 空 body 模拟凭据错误
    mockRequest: function (options) {
        var me = this;

        return new Ext.Promise(function (resolve, reject) {
            setTimeout(function () {
                var data = options.data || {};
                if (options.url.indexOf('admin/system/menus/my-tree') === 0) {
                    resolve(me.mockMenus());
                } else if (options.url === 'auth/refresh') {
                    resolve(me.mockToken());
                } else if (options.url === 'internal/auth/prepare') {
                    if (data.password === '401') {
                        me.expireSession();
                        reject({ status: 401, title: '登录状态已失效', traceId: 'mock' });
                        return;
                    }
                    if (data.account === 'nomap' && data.password === '123456') {
                        reject({ status: 400, title: '当前账号没有可用的内部员工身份。', traceId: 'mock' });
                        return;
                    }
                    if ((data.account === 'hui' || data.account === 'only') && data.password === '123456') {
                        resolve({
                            loginTicket: 'mock-ticket',
                            expiresAt: new Date(Date.now() + 5 * 60000).toISOString(),
                            organizations: me.mockOrgs(data.account)
                        });
                        return;
                    }
                    reject({ status: 401, title: null, traceId: 'mock' });
                } else if (options.url === 'internal/auth/login') {
                    if (data.loginTicket === 'mock-ticket' && data.orgId) {
                        resolve(me.mockToken());
                    } else {
                        reject({ status: 401, title: '登录票据无效或已过期', traceId: 'mock' });
                    }
                } else {
                    reject({ status: 401, title: null, traceId: 'mock' });
                }
            }, 300);
        });
    },

    // 字段与 Core InternalLoginOrgDto 对齐
    mockOrgs: function (account) {
        var orgs = [{
            employeeId: 'e1', orgId: 'o1', orgName: '宁波港东南物流集团',
            topDeptId: 'd1', topDeptName: '总部', deptId: 'd2', deptName: '信息中心'
        }, {
            employeeId: 'e2', orgId: 'o2', orgName: '舟山港域作业分公司',
            topDeptId: 'd3', topDeptName: '分公司', deptId: 'd3', deptName: '分公司'
        }];
        return account === 'only' ? orgs.slice(0, 1) : orgs;
    },

    // 与 Core 005_extjs_menu.sql 种子同构：icon 为完整类名，component 为 `目录/页面` 短路径
    // （前端映射 Hui.view.<component>）或 `dyn:<Name>` 运行期脚本页
    mockMenus: function () {
        function menu(code, name, route, icon, component, children) {
            return {
                id: code, parentId: null, systemCode: 'extjs',
                code: code, name: name, route: route || '',
                component: component || '', icon: icon || '',
                sort: 0, visible: true, enabled: true,
                children: children || []
            };
        }

        return [
            menu('system', '系统管理', 'sys', 'x-fa fa-cog', null, [
                menu('system.user', '用户管理', 'sys/user', 'x-fa fa-user', 'sys/User'),
                menu('system.role', '角色管理', 'sys/role', 'x-fa fa-users', 'sys/Role'),
                menu('system.menu', '菜单管理', 'sys/menu', 'x-fa fa-bars', 'dyn:SysMenu')
            ]),
            menu('demo', '演示', 'demo', 'x-fa fa-flask', null, [
                menu('demo.grid', 'Grid 示例', 'demo/grid', 'x-fa fa-table', 'demo/Grid'),
                menu('demo.soon', '未实现页示例', 'demo/soon', 'x-fa fa-hourglass-half', 'demo/ComingSoon')
            ])
        ];
    },

    mockToken: function () {
        return {
            tokenType: 'Bearer',
            accessToken: 'mock-access',
            expiresIn: 3600,
            refreshToken: 'mock-refresh',
            refreshTokenExpiresAt: new Date().toISOString()
        };
    }
});
