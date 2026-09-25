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
            data: values
        }).then(function (data) {
            Hui.util.Session.save(data.accessToken, data.user);
            Hui.getApplication().showMain();
        }).catch(function (error) {
            if (view.destroyed) {
                return;
            }
            me.getViewModel().set('loginError', error.traceId
                ? error.title + ' (traceId: ' + error.traceId + ')'
                : error.title);
            button.setDisabled(false).setText('登录');
        });
    }
});
