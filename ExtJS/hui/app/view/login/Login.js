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
            orgHint: '',
            businessHint: '',
            showMockHint: window.AppConfig.auth.mode === 'mock'
        }
    },

    header: false,
    listeners: { resize: 'onLoginResize' },
    bodyPadding: 0,
    bodyStyle: 'background:#0E1A24 url("resources/images/login-bg.jpg") no-repeat center / cover;',

    layout: {
        type: 'hbox',
        align: 'middle',
        pack: 'center'
    },

    items: [{
        xtype: 'panel',
        reference: 'loginCard',
        cls: 'hui-login-card',
        border: false,
        width: 600,
        height: 500,
        bodyStyle: 'background:transparent;',
        padding: '48 52',
        layout: {
            type: 'vbox',
            align: 'stretch'
        },
        defaults: {
            msgTarget: 'qtip'
        },
        items: [{
            xtype: 'container',
            height: 86,
            margin: '0 0 30',
            layout: {
                type: 'hbox',
                align: 'middle'
            },
            defaults: { xtype: 'component' },
            items: [{
                cls: 'hui-brand-badge',
                html: '<i class="x-fa fa-anchor"></i>'
            }, {
                xtype: 'container',
                style: 'margin-left:28px;',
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
                    html: '企业应用骨架 · 内部登录'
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
            // 三步：0=凭据，1=组织选择，2=业务系统选择。票据 5 分钟有效，失效后退回第 0 步
            xtype: 'container',
            reference: 'loginSteps',
            flex: 1,
            layout: 'card',
            items: [{
                xtype: 'form',
                reference: 'loginForm',
                border: false,
                bodyStyle: 'background:transparent;',
                bodyPadding: 0,
                layout: {
                    type: 'vbox',
                    align: 'stretch'
                },
                defaults: {
                    msgTarget: 'qtip'
                },
                items: [{
                    xtype: 'container',
                    height: 64,
                    cls: 'hui-login-input-row',
                    layout: {
                        type: 'hbox',
                        align: 'middle'
                    },
                    defaults: { xtype: 'component' },
                    items: [{
                        cls: 'hui-field-icon',
                        html: '<i class="x-fa fa-user"></i>',
                        width: 60
                    }, {
                        xtype: 'textfield',
                        name: 'account',
                        flex: 1,
                        cls: 'hui-field',
                        emptyText: '请输入账号',
                        allowBlank: false,
                        blankText: '请输入账号',
                        listeners: { specialkey: 'onCredentialKey' }
                    }]
                }, {
                    xtype: 'container',
                    height: 64,
                    cls: 'hui-login-input-row',
                    margin: '18 0 0',
                    layout: {
                        type: 'hbox',
                        align: 'middle'
                    },
                    defaults: { xtype: 'component' },
                    items: [{
                        cls: 'hui-field-icon',
                        html: '<i class="x-fa fa-lock"></i>',
                        width: 60
                    }, {
                        xtype: 'textfield',
                        name: 'password',
                        flex: 1,
                        cls: 'hui-field',
                        emptyText: '请输入密码',
                        inputType: 'password',
                        allowBlank: false,
                        blankText: '请输入密码',
                        listeners: { specialkey: 'onCredentialKey' }
                    }, {
                        xtype: 'button',
                        reference: 'passwordVisibility',
                        cls: 'hui-password-toggle',
                        iconCls: 'x-fa fa-eye-slash',
                        tooltip: '显示密码',
                        ariaLabel: '显示密码',
                        width: 48,
                        height: 48,
                        handler: 'onTogglePassword'
                    }]
                }, {
                    xtype: 'button',
                    reference: 'loginButton',
                    text: '下一步',
                    cls: 'hui-login-btn',
                    iconCls: 'x-fa fa-arrow-right',
                    iconAlign: 'right',
                    height: 64,
                    margin: '34 0 0',
                    handler: 'onPrepare'
                }]
            }, {
                xtype: 'panel',
                reference: 'orgPanel',
                bodyStyle: 'background:transparent;',
                border: false,
                bodyPadding: 0,
                layout: {
                    type: 'vbox',
                    align: 'stretch'
                },
                defaults: {
                    xtype: 'component'
                },
                items: [{
                    cls: 'hui-org-hint',
                    bind: { html: '{orgHint}' }
                }, {
                    xtype: 'container',
                    reference: 'orgList',
                    flex: 1,
                    margin: '6 0 0',
                    scrollable: 'y',
                    layout: {
                        type: 'vbox',
                        align: 'stretch'
                    }
                }, {
                    xtype: 'button',
                    reference: 'backButton',
                    text: '返回重新输入账号',
                    cls: 'hui-back-link',
                    margin: '12 0 0',
                    handler: 'onBackToCredentials'
                }]
            }, {
                // 业务系统只能在登录时定，运行期不换（顶栏只换组织）；只有一个可进入系统时这一步直接跳过
                xtype: 'panel',
                reference: 'businessPanel',
                bodyStyle: 'background:transparent;',
                border: false,
                bodyPadding: 0,
                layout: {
                    type: 'vbox',
                    align: 'stretch'
                },
                defaults: {
                    xtype: 'component'
                },
                items: [{
                    cls: 'hui-org-hint',
                    bind: { html: '{businessHint}' }
                }, {
                    xtype: 'container',
                    reference: 'businessList',
                    flex: 1,
                    margin: '6 0 0',
                    scrollable: 'y',
                    layout: {
                        type: 'vbox',
                        align: 'stretch'
                    }
                }, {
                    xtype: 'button',
                    reference: 'businessBackButton',
                    text: '返回重新选择组织',
                    cls: 'hui-back-link',
                    margin: '12 0 0',
                    handler: 'onBackToOrgs'
                }]
            }]
        }, {
            xtype: 'component',
            cls: 'hui-form-mockhint',
            hidden: true,
            margin: '14 0 0',
            bind: { hidden: '{!showMockHint}' },
            html: '演示模式：hui / 123456（两个组织）、only / 123456（单组织）、nomap / 123456（无员工身份）；密码 401 模拟会话过期'
        }]
    }]
});
