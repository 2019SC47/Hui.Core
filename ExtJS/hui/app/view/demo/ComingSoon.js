Ext.define('Hui.view.demo.ComingSoon', {
    extend: 'Ext.panel.Panel',

    bodyPadding: 24,

    initComponent: function () {
        var me = this;

        me.addDocked({
            xtype: 'component',
            dock: 'top',
            cls: 'hui-state-block',
            html: '<div class="hui-state-title">' + me.title + ' · 未实现</div>' +
                '<div class="hui-state-text">该页面为第二阶段（System 管理）占位示例，当前仅演示菜单注册与 Tab 打开链路</div>'
        });

        me.callParent(arguments);
    }
});
