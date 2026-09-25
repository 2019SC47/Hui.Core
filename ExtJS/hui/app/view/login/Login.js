Ext.define('Hui.view.login.Login', {
    extend: 'Ext.panel.Panel',
    xtype: 'app-login',

    requires: [
        'Hui.view.login.LoginController'
    ],

    controller: 'login',

    viewModel: {
        data: {
            appTitle: window.AppConfig.appTitle,
            loginError: ''
        }
    },

    layout: {
        type: 'vbox',
        align: 'center',
        pack: 'center'
    },

    items: [{
        xtype: 'form',
        reference: 'loginForm',
        width: 340,
        bodyPadding: 20,
        bind: {
            title: '{appTitle}'
        },
        defaults: {
            anchor: '100%',
            labelWidth: 60
        },
        items: [{
            xtype: 'textfield',
            name: 'userName',
            fieldLabel: '用户名',
            allowBlank: false,
            blankText: '请输入用户名'
        }, {
            xtype: 'textfield',
            name: 'password',
            fieldLabel: '密码',
            inputType: 'password',
            allowBlank: false,
            blankText: '请输入密码'
        }, {
            xtype: 'component',
            reference: 'errorDisplay',
            hidden: true,
            style: 'color:#c0392b; padding-left:60px;',
            bind: {
                html: '{loginError}',
                hidden: '{!loginError}'
            }
        }, {
            xtype: 'button',
            reference: 'loginButton',
            text: '登录',
            margin: '12 0 0 60',
            handler: 'onLogin'
        }]
    }]
});
