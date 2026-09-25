Ext.define('Hui.view.main.Main', {
    extend: 'Ext.panel.Panel',
    xtype: 'app-main',

    viewModel: {
        data: {
            appTitle: window.AppConfig.appTitle
        }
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
