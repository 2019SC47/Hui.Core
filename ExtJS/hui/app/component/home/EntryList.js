/**
 * 首页条目列表：色块 + 主文案 + 次要文案 + 右侧时间，用于待办、最近打开、异常提醒、公告明细。
 *
 * 不用 grid：这些行没有列语义，排序/选择/表头都用不上，grid 只带来边框线与行高噪音。
 * 文本一律走 htmlEncode 格式器；色块颜色只接受 #rgb/#rrggbb，防止外部字符串拼进 style。
 */
Ext.define('Hui.component.home.EntryList', {
    extend: 'Ext.view.View',
    alias: 'widget.hui-home-entries',

    cls: 'hui-home-entries',
    itemSelector: 'div.hui-home-entry',
    overItemCls: 'hui-home-entry--over',
    selectedItemCls: '',
    scrollable: 'y',
    margin: 0,

    emptyText: '<div class="hui-home-entries-empty">暂无数据</div>',

    fields: ['color', 'primary', 'secondary', 'meta', 'ref'],

    initComponent: function () {
        var me = this;

        me.tpl = new Ext.XTemplate(
            '<tpl for=".">',
            '<div class="hui-home-entry" data-idx="{[xindex - 1]}" title="{primary:htmlEncode}">',
            '<span class="hui-home-entry__dot" style="background:{[this.safeColor(values.color)]}"></span>',
            '<div class="hui-home-entry__main">',
            '<div class="hui-home-entry__primary">{primary:htmlEncode}</div>',
            '<tpl if="secondary"><div class="hui-home-entry__secondary">{secondary:htmlEncode}</div></tpl>',
            '</div>',
            '<tpl if="meta"><div class="hui-home-entry__meta">{meta:htmlEncode}</div></tpl>',
            '</div>',
            '</tpl>',
            {
                safeColor: function (color) {
                    return /^#[0-9a-fA-F]{3,8}$/.test(color || '') ? color : '#c8cdd4';
                }
            }
        );

        me.store = Ext.create('Ext.data.Store', {
            fields: me.fields,
            data: me.entries || []
        });

        me.on('itemclick', function (view, record) {
            me.fireEvent('entryclick', me, record);
        });

        me.callParent(arguments);
    },

    setEntries: function (entries) {
        this.store.loadData(entries || []);
    }
});
