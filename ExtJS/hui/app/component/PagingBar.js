/**
 * 中文分页条：左侧记录数，右侧每页条数与翻页。
 * 沿用 Ext.toolbar.Paging 的翻页能力，只重排条目并精简为 上一页 / 当前页 / 下一页。
 */
Ext.define('Hui.component.PagingBar', {
    extend: 'Ext.toolbar.Paging',

    alias: 'widget.hui-paging',

    cls: 'hui-paging',

    defaultPageSizes: [10, 20, 50, 100],

    // 统计走自定义 totalItem，不用父类固定在末尾的 displayItem
    displayInfo: false,
    prependButtons: true,

    prevText: '上一页',
    nextText: '下一页',

    initComponent: function () {
        var me = this;

        me.items = [{
            xtype: 'tbtext',
            itemId: 'totalItem',
            cls: 'hui-paging-total',
            text: '共 0 条记录'
        }, '->', '每页', {
            xtype: 'combobox',
            width: 66,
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
        }, '条'];

        me.callParent(arguments);

        me.store.on({
            scope: me,
            load: 'updateTotalText'
        });
        // 本地数据 store 在构造期就已完成首次 load，此时监听尚未挂上，需补一次初始值
        me.updateTotalText(me.store);
    },

    getPagingItems: function () {
        var byId = {};

        Ext.each(this.callParent(), function (item) {
            if (item && item.itemId) {
                byId[item.itemId] = item;
            }
        });
        return [byId.prev, byId.inputItem, byId.next];
    },

    updateTotalText: function (store) {
        this.child('#totalItem').setText('共 ' + store.getTotalCount() + ' 条记录');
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
