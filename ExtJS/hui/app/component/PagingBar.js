/**
 * 中文分页条，附每页条数选择。
 */
Ext.define('Hui.component.PagingBar', {
    extend: 'Ext.toolbar.Paging',

    alias: 'widget.hui-paging',

    defaultPageSizes: [10, 20, 50, 100],

    beforePageText: '第',
    afterPageText: '页 / 共 {0} 页',
    displayMsg: '{0} - {1}，共 {2} 条',
    emptyMsg: '没有数据',
    firstText: '首页',
    prevText: '上一页',
    nextText: '下一页',
    lastText: '尾页',
    refreshText: '刷新',
    displayInfo: true,

    initComponent: function () {
        var me = this;

        me.items = [
            '-',
            '每页',
            {
                xtype: 'combobox',
                width: 70,
                editable: false,
                queryMode: 'local',
                displayField: 'val',
                valueField: 'val',
                store: {
                    fields: ['val'],
                    data: Ext.Array.map(me.pageSizes || me.defaultPageSizes, function (size) {
                        return [size];
                    })
                },
                listeners: {
                    change: 'onPageSizeChange',
                    afterrender: function (box) {
                        box.suspendEvent('change');
                        box.setValue(me.store.getPageSize());
                        box.resumeEvent('change');
                    }
                }
            },
            '条'
        ];

        me.callParent(arguments);
    },

    onPageSizeChange: function (box, newValue, oldValue) {
        var store = this.store;

        if (oldValue === undefined || !newValue || newValue === store.getPageSize()) {
            return;
        }
        store.setPageSize(newValue);
        store.loadPage(1);
    }
});
