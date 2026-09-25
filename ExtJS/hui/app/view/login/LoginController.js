Ext.define('Hui.view.login.LoginController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.login',

    requires: [
        'Hui.util.Api',
        'Hui.util.Session'
    ],

    // 第一步：校验账号密码，换取 5 分钟有效的 loginTicket 与可选组织列表
    onPrepare: function (button) {
        var me = this,
            form = me.lookupReference('loginForm').getForm();

        if (!form.isValid()) {
            return;
        }

        var values = form.getValues();

        button.setDisabled(true).setText('正在验证...');
        me.setError('');

        Hui.util.Api.request({
            url: 'internal/auth/prepare',
            method: 'POST',
            noAuth: true,
            data: { account: values.account, password: values.password }
        }).then(function (result) {
            if (me.getView().destroyed) {
                return;
            }
            me._ticket = result.loginTicket;
            me._account = values.account;
            me.buildOrgRows(result.organizations);
            me.getViewModel().set('orgHint', '选择本次登录的组织：');
            me.lookupReference('loginSteps').setActiveItem(me.lookupReference('orgPanel'));
        }).catch(function (error) {
            if (me.getView().destroyed) {
                return;
            }
            button.setDisabled(false).setText('下一步');
            me.fail(error, '账号或密码不正确');
        });
    },

    // 组织行内容由 prepare 返回的数据决定，名称统一 HTML 转义
    buildOrgRows: function (organizations) {
        var me = this,
            list = me.lookupReference('orgList');

        list.removeAll(true);
        Ext.each(organizations, function (org) {
            list.add({
                xtype: 'component',
                cls: 'hui-org-row',
                html: '<span class="hui-org-main"><span class="hui-org-name">' + Ext.String.htmlEncode(org.orgName) +
                    '</span><span class="hui-org-dept">' + Ext.String.htmlEncode(org.topDeptName) + ' / ' +
                    Ext.String.htmlEncode(org.deptName) + '</span></span>' +
                    '<i class="x-fa fa-sign-in-alt hui-org-arrow"></i>',
                listeners: {
                    element: 'el',
                    click: function () {
                        me.onPickOrg(org);
                    }
                }
            });
        });
    },

    // 第二步：票据 + 组织换正式内部 Token（Platform=internal）
    onPickOrg: function (org) {
        var me = this;

        if (me._picking) {
            return;
        }
        me._picking = true;
        me.getViewModel().set('orgHint', '正在登录...');

        Hui.util.Api.request({
            url: 'internal/auth/login',
            method: 'POST',
            noAuth: true,
            data: { loginTicket: me._ticket, orgId: org.orgId }
        }).then(function (token) {
            Hui.util.Session.saveTokens(token, me._account);
            Hui.util.Session.saveOrg(org);
            Hui.getApplication().showMain();
        }).catch(function (error) {
            if (me.getView().destroyed) {
                return;
            }
            me._picking = false;
            // 票据失效只能重走凭据；业务错误（如所选组织被禁用）留在本步换组织重试
            if (error.status === 401) {
                me.backToCredentials();
                me.fail(error, '登录票据已过期，请重新输入密码');
            } else {
                me.getViewModel().set('orgHint', '选择本次登录的组织：');
                me.fail(error, '登录失败');
            }
        });
    },

    onBackToCredentials: function () {
        this.backToCredentials();
        this.setError('');
    },

    backToCredentials: function () {
        var me = this,
            button = me.lookupReference('loginButton');

        me._ticket = null;
        me._picking = false;
        me.lookupReference('loginSteps').setActiveItem(me.lookupReference('loginForm'));
        button.setDisabled(false).setText('下一步');
    },

    fail: function (error, fallbackTitle) {
        var message = error.title || (error.status === 401 ? fallbackTitle : '请求失败 (' + error.status + ')');

        this.setError(error.traceId ? message + ' (traceId: ' + error.traceId + ')' : message);
    },

    setError: function (message) {
        this.getViewModel().set('loginError', message);
    }
});
