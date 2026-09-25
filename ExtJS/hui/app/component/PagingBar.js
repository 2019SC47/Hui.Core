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
            text: '共 - 条记录'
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
    },

    afterRender: function () {
        this.callParent(arguments);
        // 内存 store 在分页条绑到 store 之前就已加载完毕，不会再有 load 事件，首屏统计要补刷一次
        this.updateBarInfo();
    },

    // 作为 grid 的 dockedItems 时，initComponent 阶段还没拿到 store，统计只能在 Paging 自己的 onLoad 里刷
    onLoad: function () {
        var totalItem = this.child('#totalItem'),
            store = this.store;

        this.callParent(arguments);
        // getTotalCount 统一口径：远程分页是 reader 返回的总数，内存 store 是数据集全量；getCount 只有当页数
        if (totalItem && store && !store.isEmptyStore) {
            totalItem.setText('共 ' + store.getTotalCount() + ' 条记录');
        }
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

    onPageSizeChange: function (box, newValue, oldValue) {
        var store = this.store;

        if (oldValue === undefined || !newValue || newValue === store.getPageSize()) {
            return;
        }
        store.setPageSize(newValue);
        store.loadPage(1);
    }
});
