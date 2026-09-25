Ext.define('Hui.view.main.Main', {
    extend: 'Ext.panel.Panel',
    xtype: 'app-main',

    requires: ['Hui.util.Session'],

    viewModel: {
        data: {
            appTitle: window.AppConfig.appTitle,
            account: ''
        }
    },

    initComponent: function () {
        this.callParent(arguments);
        this.getViewModel().set('account', Hui.util.Session.getAccount() || '');
    },

    layout: {
        type: 'border',
        pack: 'start'
    },

    items: [{
        region: 'north',
        xtype: 'toolbar',
        ui: 'header',
        items: [{
            xtype: 'tbtext',
            bind: {
                text: '{appTitle}'
            }
        }, '->', {
            xtype: 'tbtext',
            bind: {
                text: '{account}'
            }
        }, {
            xtype: 'tbtext',
            cls: 'hui-logout-link',
            text: '退出',
            listeners: {
                element: 'el',
                click: function () {
                    // Core 暂无登出/撤销接口，退出仅清本地会话
                    Hui.util.Session.clear();
                    Hui.getApplication().showLogin();
                }
            }
        }]
    }, {
        region: 'center',
        xtype: 'tabpanel',
        deferredRender: false,
        items: [{
            title: 'Home',
            closable: false,
            html: 'Hui ExtJS base framework'
        }]
    }]
});
