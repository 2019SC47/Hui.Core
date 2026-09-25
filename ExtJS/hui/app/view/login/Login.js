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
            loginError: '',
            showMockHint: window.AppConfig.auth.mode === 'mock'
        }
    },

    header: false,
    bodyPadding: 0,
    bodyStyle: 'background:#0E1A24 url("resources/images/login-bg.jpg") no-repeat center / cover;',

    layout: {
        type: 'hbox',
        align: 'middle',
        pack: 'center'
    },

    items: [{
        xtype: 'form',
        reference: 'loginForm',
        cls: 'hui-login-card',
        border: false,
        responsiveConfig: {
            'width < 560': { width: 340 },
            'width >= 560': { width: 460 }
        },
        height: 408,
        padding: '36 40',
        layout: {
            type: 'vbox',
            align: 'stretch'
        },
        defaults: {
            msgTarget: 'qtip'
        },
        items: [{
            xtype: 'container',
            height: 56,
            margin: '2 0 30',
            layout: {
                type: 'hbox',
                align: 'middle'
            },
            items: [{
                xtype: 'component',
                cls: 'hui-brand-badge',
                html: '<i class="x-fa fa-anchor"></i>'
            }, {
                xtype: 'container',
                style: 'margin-left:14px;',
                layout: {
                    type: 'vbox',
                    align: 'start'
                },
                defaults: { xtype: 'component' },
                items: [{
                    cls: 'hui-brand-name',
                    bind: { html: '{appTitle}' }
                }, {
                    cls: 'hui-brand-sub',
                    html: '企业应用骨架 · 请登录'
                }]
            }]
        }, {
            xtype: 'component',
            cls: 'hui-form-hint',
            hidden: true,
            margin: '0 0 10',
            bind: {
                html: '{loginError}',
                hidden: '{!loginError}'
            }
        }, {
            xtype: 'container',
            height: 48,
            layout: {
                type: 'hbox',
                align: 'middle'
            },
            defaults: { xtype: 'component' },
            items: [{
                cls: 'hui-field-icon',
                html: '<i class="x-fa fa-user"></i>',
                width: 34
            }, {
                xtype: 'textfield',
                name: 'userName',
                flex: 1,
                cls: 'hui-field',
                emptyText: '请输入账号',
                allowBlank: false,
                blankText: '请输入账号'
            }]
        }, {
            xtype: 'container',
            height: 48,
            margin: '10 0 0',
            layout: {
                type: 'hbox',
                align: 'middle'
            },
            defaults: { xtype: 'component' },
            items: [{
                cls: 'hui-field-icon',
                html: '<i class="x-fa fa-lock"></i>',
                width: 34
            }, {
                xtype: 'textfield',
                name: 'password',
                flex: 1,
                cls: 'hui-field',
                emptyText: '请输入密码',
                inputType: 'password',
                allowBlank: false,
                blankText: '请输入密码'
            }]
        }, {
            xtype: 'button',
            reference: 'loginButton',
            text: '登录',
            cls: 'hui-login-btn',
            height: 44,
            margin: '30 0 0',
            handler: 'onLogin'
        }, {
            xtype: 'component',
            cls: 'hui-form-mockhint',
            hidden: true,
            margin: '18 0 0',
            bind: { hidden: '{!showMockHint}' },
            html: '演示模式：hui / 123456（密码 401 模拟会话过期）'
        }]
    }]
});
