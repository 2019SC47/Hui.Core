Ext.define('Hui.view.login.LoginController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.login',

    requires: [
        'Hui.util.Api',
        'Hui.util.Session'
    ],

    onLogin: function (button) {
        var me = this,
            view = me.getView(),
            loginForm = me.lookupReference('loginForm').getForm();

        if (!loginForm.isValid()) {
            return;
        }

        var values = loginForm.getValues();

        button.setDisabled(true).setText('登录中...');
        me.getViewModel().set('loginError', '');

        Hui.util.Api.request({
            url: 'auth/login',
            method: 'POST',
            noAuth: true,
            data: { account: values.account, password: values.password }
        }).then(function (token) {
            Hui.util.Session.saveTokens(token, values.account);
            Hui.getApplication().showMain();
        }).catch(function (error) {
            if (view.destroyed) {
                return;
            }
            var message = error.title ||
                (error.status === 401 ? '账号或密码不正确' : '请求失败 (' + error.status + ')');
            me.getViewModel().set('loginError', error.traceId
                ? message + ' (traceId: ' + error.traceId + ')'
                : message);
            button.setDisabled(false).setText('登录');
        });
    }
});
