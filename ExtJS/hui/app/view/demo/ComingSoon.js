Ext.define('Hui.view.demo.ComingSoon', {
    extend: 'Ext.panel.Panel',

    bodyPadding: 24,

    dockedItems: [{
        xtype: 'component',
        dock: 'top',
        cls: 'hui-state-block',
        tpl: [
            '<div class="hui-state-title">{title} · 未实现</div>',
            '<div class="hui-state-text">该页面为第二阶段（System 管理）占位示例，当前仅演示菜单注册与 Tab 打开链路</div>'
        ]
    }],

    initComponent: function () {
        var me = this;

        me.callParent(arguments);
        me.getDockedItems('component[dock="top"]')[0].setData({ title: me.getTitle() });
    }
});
