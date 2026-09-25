Ext.define('Hui.view.error.NotFound', {
    extend: 'Ext.panel.Panel',

    route: '',
    missingComponent: '',

    bodyPadding: 24,
    layout: {
        type: 'vbox',
        align: 'center',
        pack: 'center'
    },

    initComponent: function () {
        var me = this,
            reason = me.missingComponent
                ? '组件 ' + me.missingComponent + ' 未注册或尚未开发'
                : '路由 ' + me.route + ' 不在当前菜单中';

        me.addDocked({
            xtype: 'component',
            dock: 'top',
            cls: 'hui-state-block',
            html: '<div class="hui-state-title">页面不可用</div><div class="hui-state-text">' + reason + '</div>'
        });

        me.callParent(arguments);
    }
});
