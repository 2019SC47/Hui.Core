/**
 * 常用功能图标卡网格：每张卡 = 图标 + 菜单名，编辑态用 CSS 露出移除与左右移按钮。
 *
 * 编辑态不重绘模板，只给容器加 class：卡片数据来自菜单树，重绘会丢滚动位置，也让点选状态断掉。
 * 排序用按钮而不是拖拽，与 ERP_A 的手写 DOM 拖拽相比行为可预期，也避开了 Dataview 无原生网格重排。
 */
Ext.define('Hui.component.home.TileGrid', {
    extend: 'Ext.view.View',
    alias: 'widget.hui-home-tiles',

    cls: 'hui-home-tiles',
    itemSelector: 'div.hui-home-tile',
    overItemCls: 'hui-home-tile--over',
    scrollable: 'y',
    margin: 0,

    emptyText: '<div class="hui-home-tiles-empty">还没有常用功能，点右上角「添加」挑选菜单</div>',

    fields: ['code', 'name', 'icon', 'path'],

    initComponent: function () {
        var me = this;

        me.tpl = new Ext.XTemplate(
            '<tpl for=".">',
            '<div class="hui-home-tile" data-idx="{[xindex - 1]}" title="{name:htmlEncode}{[this.subTitle(values)]}">',
            '<span class="hui-home-tile__icon {[this.safeCls(values.icon)]}"></span>',
            '<div class="hui-home-tile__name">{name:htmlEncode}</div>',
            '<span class="hui-home-tile__move hui-home-tile__move--left" data-action="left" data-idx="{[xindex - 1]}" role="button" title="左移"></span>',
            '<span class="hui-home-tile__move hui-home-tile__move--right" data-action="right" data-idx="{[xindex - 1]}" role="button" title="右移"></span>',
            '<span class="hui-home-tile__remove" data-action="remove" data-idx="{[xindex - 1]}" role="button" title="移除">×</span>',
            '</div>',
            '</tpl>',
            {
                safeCls: function (value) {
                    return /^[\w\- ]+$/.test(value || '') ? value : 'x-fa fa-th-large';
                },
                subTitle: function (values) {
                    return values.path ? '（' + values.path + '）' : '';
                }
            }
        );

        me.store = Ext.create('Ext.data.Store', {
            fields: me.fields,
            data: me.tiles || []
        });

        me.on('afterrender', me.bindTileActions, me, { single: true });

        me.callParent(arguments);
    },

    bindTileActions: function (view) {
        var me = this;

        view.getEl().on('click', function (e) {
            var actionEl = e.getTarget('[data-action]', 6);

            if (actionEl && me.editable) {
                var index = parseInt(actionEl.getAttribute('data-idx'), 10);

                e.stopEvent();
                me.fireEvent('tileaction', me, actionEl.getAttribute('data-action'), index);
                return;
            }
            if (e.getTarget('.hui-home-tile', 6)) {
                me.fireEvent('tileclick', me, view.getRecord(e.getTarget('.hui-home-tile', 6)));
            }
        });
    },

    setEditable: function (editing) {
        var me = this;

        me.editable = !!editing;
        if (me.getEl()) {
            me[editing ? 'addCls' : 'removeCls']('hui-home-tiles--edit');
        }
    },

    setTiles: function (tiles) {
        this.store.loadData(tiles || []);
    },

    getTiles: function () {
        return this.store.getRange().map(function (record) {
            return record.getData();
        });
    }
});
