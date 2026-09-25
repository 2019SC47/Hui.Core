Ext.define('Hui.util.Api', {
    singleton: true,

    requires: ['Hui.util.Session'],

    // 由 Application 注入，401 时退回登录视图
    onUnauthorized: Ext.emptyFn,

    /**
     * 唯一请求出口，返回 Promise。
     * options: { url, method, data }，url 为 auth/login 这类相对路径。
     * 失败统一 reject { status, title, traceId }。
     */
    request: function (options) {
        return window.AppConfig.auth.mode === 'mock'
            ? this.mockRequest(options)
            : this.remoteRequest(options);
    },

    remoteRequest: function (options) {
        var me = this;

        return new Ext.Promise(function (resolve, reject) {
            var headers = { 'Content-Type': 'application/json' };
            var token = Hui.util.Session.getToken();
            if (token) {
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

    // Core 的 API 约定：成功直接返回 DTO，错误为 ABP problem+json，响应头带 X-Trace-Id
    buildError: function (response) {
        var error = {
            status: response.status,
            title: '请求失败 (' + response.status + ')',
            traceId: response.headers ? response.headers['x-trace-id'] : null
        };

        if (response.status === 401) {
            Hui.util.Session.clear();
            this.onUnauthorized();
            return error;
        }

        try {
            var body = Ext.decode(response.responseText);
            if (body.title) {
                error.title = body.title;
            }
            error.traceId = body.traceId || error.traceId;
        } catch (e) {
            // 非 JSON 响应保留默认错误描述
        }

        return error;
    },

    // mock 场景：hui/123456 登录成功；密码 401 模拟会话过期；其余模拟凭据错误
    mockRequest: function (options) {
        var me = this;

        return new Ext.Promise(function (resolve, reject) {
            setTimeout(function () {
                if (options.url !== 'auth/login') {
                    reject({ status: 404, title: 'mock 模式未实现: ' + options.url, traceId: null });
                    return;
                }
                if (options.data.userName === 'hui' && options.data.password === '123456') {
                    resolve({
                        accessToken: 'mock-token',
                        user: { id: 1, userName: 'hui', displayName: '演示用户' }
                    });
                } else if (options.data.password === '401') {
                    Hui.util.Session.clear();
                    me.onUnauthorized();
                    reject({ status: 401, title: '登录状态已失效', traceId: 'mock' });
                } else {
                    reject({ status: 400, title: '用户名或密码不正确', traceId: 'mock' });
                }
            }, 300);
        });
    }
});
