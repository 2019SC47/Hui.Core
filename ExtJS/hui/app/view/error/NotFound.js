Ext.define('Hui.view.error.NotFound', {
    extend: 'Ext.panel.Panel',

    route: '',
    missingComponent: '',
    reasonText: '',

    bodyPadding: 24,

    dockedItems: [{
        xtype: 'component',
        dock: 'top',
        cls: 'hui-state-block',
        tpl: [
            '<div class="hui-state-title">页面不可用</div>',
            '<div class="hui-state-text">{reason}</div>'
        ]
    }],

    initComponent: function () {
        var me = this,
            reason = me.reasonText || (me.missingComponent
                ? '组件 ' + me.missingComponent + ' 尚未开发'
                : '路由 ' + me.route + ' 不在当前菜单中');

        me.callParent(arguments);
        me.getDockedItems('component[dock="top"]')[0].setData({ reason: reason });
    }
});
