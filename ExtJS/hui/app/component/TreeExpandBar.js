/**
 * 树面板顶部工具条：全部展开 / 全部折叠，可追加自定义项。
 */
Ext.define('Hui.component.TreeExpandBar', {
    extend: 'Ext.toolbar.Toolbar',

    alias: 'widget.hui-treeexpandbar',

    initComponent: function () {
        var me = this;

        me.items = [{
            iconCls: 'x-fa fa-angle-double-down',
            tooltip: '全部展开',
            handler: function () {
                me.up('treepanel').expandAll();
            }
        }, {
            iconCls: 'x-fa fa-angle-double-up',
            tooltip: '全部折叠',
            handler: function () {
                me.up('treepanel').collapseAll();
            }
        }].concat(me.extraItems || []);

        me.callParent(arguments);
    }
});
