/**
 * 首页指标条：一行若干「标签 + 数值 + 次要说明」，可点击复现对应列表。
 *
 * 不用 grid：首页指标是判断依据不是数据行，表格头与行列对齐在这里只增加噪音。
 * 所有文案在模板里 htmlEncode，说明文案挂 title 悬浮看全文。
 */
Ext.define('Hui.component.home.MetricTiles', {
    extend: 'Ext.Component',
    alias: 'widget.hui-home-metrics',

    cls: 'hui-home-metrics',

    /** [{label, value, sub, tip, ref}] */
    tiles: null,

    initComponent: function () {
        var me = this;

        me.on('afterrender', me.bindTileClick, me, { single: true });

        me.html = me.buildHtml(me.tiles || []);

        me.callParent(arguments);
    },

    setTiles: function (tiles) {
        this.tiles = tiles || [];
        this.update(this.buildHtml(this.tiles));
    },

    bindTileClick: function (cmp) {
        var me = this;

        cmp.getEl().on('click', function (e) {
            var tileEl = e.getTarget('.hui-home-metric', 6);
            var index;

            if (!tileEl) {
                return;
            }
            e.stopEvent();
            index = parseInt(tileEl.getAttribute('data-idx'), 10);
            me.fireEvent('tileclick', me, (me.tiles || [])[index], index);
        });
    },

    buildHtml: function (tiles) {
        var enc = Ext.String.htmlEncode;
        var html = '';

        Ext.each(tiles, function (tile, index) {
            var clickable = tile.ref ? ' hui-home-metric--link' : '';

            html += '<div class="hui-home-metric' + clickable + '" data-idx="' + index + '"' +
                (tile.tip ? ' title="' + enc(String(tile.tip)) + '"' : '') + '>' +
                '<div class="hui-home-metric__label">' + enc(tile.label || '') + '</div>' +
                '<div class="hui-home-metric__value">' + enc(tile.value === undefined || tile.value === null ? '—' : String(tile.value)) + '</div>' +
                (tile.sub ? '<div class="hui-home-metric__sub">' + enc(tile.sub) + '</div>' : '') +
                '</div>';
        });

        return '<div class="hui-home-metric-row">' + (html || '<div class="hui-home-metric__sub">暂无可展示的指标</div>') + '</div>';
    }
});
