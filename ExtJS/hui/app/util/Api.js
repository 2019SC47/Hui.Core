Ext.define('Hui.util.Api', {
    singleton: true,

    requires: ['Hui.util.Session'],

    // 由 Application 注入，会话失效时退回登录视图
    onUnauthorized: Ext.emptyFn,

    /**
     * 唯一请求出口，返回 Promise。
     * options: { url, method, data, noAuth }，url 为 auth/login 这类相对路径；
     * noAuth 用于登录/刷新：不带 token，401 也不触发刷新链路。
     * 失败统一 reject { status, title, traceId }，title 缺省时由调用方按 status 兜底。
     */
    request: function (options) {
        var me = this;

        if (window.AppConfig.auth.mode === 'mock') {
            return this.mockRequest(options);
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

    send: function (options) {
        var me = this;

        return new Ext.Promise(function (resolve, reject) {
            var headers = { 'Content-Type': 'application/json' };
            var token = Hui.util.Session.getAccessToken();
            if (token && !options.noAuth) {
                headers.Authorization = 'Bearer ' + token;
            }

            Ext.Ajax.request({
                url: window.AppConfig.auth.baseUrl + options.url,
                method: options.method || 'GET',
                headers: headers,
                jsonData: options.data,
                success: function (response) {
                    resolve(Ext.decode(response.responseText));
                },
                failure: function (response) {
                    reject(me.buildError(response));
                }
            });
        });
    },

    // Access Token 过期时用 Refresh Token 换新令牌对（Core: POST auth/refresh）
    refresh: function () {
        var refreshToken = Hui.util.Session.getRefreshToken();

        if (!refreshToken) {
            return new Ext.Promise(function (resolve, reject) {
                reject({ status: 401, title: '登录状态已失效', traceId: null });
            });
        }

        return this.send({
            url: 'auth/refresh',
            method: 'POST',
            noAuth: true,
            data: { refreshToken: refreshToken }
        }).then(function (token) {
            Hui.util.Session.saveTokens(token);
        });
    },

    expireSession: function () {
        Hui.util.Session.clear();
        this.onUnauthorized();
    },

    // Core 的 API 约定：成功直接返回 DTO，错误为 ABP problem+json，响应头带 X-Trace-Id
    buildError: function (response) {
        var error = {
            status: response.status,
            title: null,
            traceId: response.headers ? response.headers['x-trace-id'] : null
        };

        try {
            var body = Ext.decode(response.responseText);
            error.title = body.title || null;
            error.traceId = body.traceId || error.traceId;
        } catch (e) {
            // 登录失败等场景 Core 返回空 body，保留默认描述由调用方兜底
        }

        return error;
    },

    // mock 与 Core v1 契约同形态。场景：hui/123456 成功；密码 401 模拟会话过期；其余按 401 空 body 模拟凭据错误
    mockRequest: function (options) {
        var me = this;

        return new Ext.Promise(function (resolve, reject) {
            setTimeout(function () {
                var data = options.data || {};
                if (options.url.indexOf('system/menus/my-tree') === 0) {
                    resolve(me.mockMenus());
                } else if (options.url === 'auth/refresh') {
                    resolve(me.mockToken());
                } else if (options.url === 'auth/login' && data.account === 'hui' && data.password === '123456') {
                    resolve(me.mockToken());
                } else if (options.url === 'auth/login' && data.password === '401') {
                    me.expireSession();
                    reject({ status: 401, title: '登录状态已失效', traceId: 'mock' });
                } else {
                    reject({ status: 401, title: null, traceId: 'mock' });
                }
            }, 300);
        });
    },

    // 与 MenuTreeDto 对齐；component 留空的叶子走统一"未实现"占位页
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
            menu('sys', '系统管理', null, 'fa-cogs', null, [
                menu('sys:user', '用户管理', 'sys/user', 'fa-user', 'Hui.view.demo.ComingSoon'),
                menu('sys:role', '角色管理', 'sys/role', 'fa-users', 'Hui.view.demo.ComingSoon'),
                menu('sys:menu', '菜单管理', 'sys/menu', 'fa-sitemap', 'Hui.view.demo.ComingSoon')
            ]),
            menu('demo', '组件示例', null, 'fa-flask', null, [
                menu('demo:grid', 'Grid 示例', 'demo/grid', 'fa-table', 'Hui.view.demo.Grid'),
                menu('demo:soon', '未实现页示例', 'demo/soon', 'fa-hourglass-half', 'Hui.view.demo.ComingSoon')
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
