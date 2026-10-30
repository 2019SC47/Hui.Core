/**
 * 中文分页条：翻页按钮组 + 每页条数 + 记录统计。
 * 形态对齐 ERP_A `extend/PagingBar.js`（首页/上一页/第X共Y页/下一页/尾页/刷新 + 每页条数），
 * 统计直接用父类 displayItem：它取 store.getTotalCount()，远程分页是 reader 总数、内存 store 是全量。
 */
Ext.define('Hui.component.PagingBar', {
    extend: 'Ext.toolbar.Paging',

    alias: 'widget.hui-paging',

    requires: ['Hui.util.GridCrud'],

    cls: 'hui-paging',

    defaultPageSizes: [10, 20, 50, 100],

    displayInfo: true,

    beforePageText: '第',

    afterPageText: '共 {0} 页',

    displayMsg: '第 {0} - {1} 条，共 {2} 条',

    emptyMsg: '没有数据',

    firstText: '首页',

    prevText: '上一页',

    nextText: '下一页',

    lastText: '尾页',

    refreshText: '刷新',

    initComponent: function () {
        var me = this;

        me.items = ['-', '每页', {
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
                change: function (box, newValue, oldValue) {
                    me.onPageSizeChange(box, newValue, oldValue);
                },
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
        this.updateInfo();
    },

    bindStore: function (store, initial) {
        this.callParent(arguments);
        if (this.store && this.store.isStore) {
            Hui.util.GridCrud.guardLoad(this.store);
        }
    },

    // 父类对空页直接置 0 并禁用全部翻页按钮（Paging.js:501 isEmpty 分支），
    // 删掉本页最后一条后会停在空白页且无法后退；这里回退到上一有效页再按正常空页处理
    onLoad: function (store, records, successful) {
        var pageCount,
            target;

        if (successful && store.getCount() === 0 && store.currentPage > 1) {
            pageCount = Math.max(1, Math.ceil(store.getTotalCount() / (store.getPageSize() || 1)));
            target = Math.max(1, Math.min(store.currentPage - 1, pageCount));
            store.loadPage(target);
            return;
        }
        this.callParent(arguments);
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
