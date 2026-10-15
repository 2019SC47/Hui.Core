/**
 * 首页板块外壳：标题 + 计数徽标在头部左侧，动作按钮靠右，内容区内边距由子类决定。
 *
 * 这里不设 referenceHolder：板块内的子件 reference 要注册到首页那层才能被首页取到，
 * 中间多一层 holder 会让 lookupReference 静默返回 undefined。
 * 徽标是本类私有部件，直接持实例引用，不占用 reference 名。
 */
Ext.define('Hui.component.home.SectionPanel', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.hui-home-section',

    cls: 'hui-home-sec',
    border: false,
    collapsible: false,
    bodyPadding: 0,
    scrollable: false,

    /** 计数徽标文案，空则不占位 */
    countText: '',

    /** 右侧动作：[{text, tooltip, handler, hidden, reference}]，按声明顺序从右往左排 */
    secActions: null,

    initComponent: function () {
        var me = this;

        me.countBadge = Ext.create('Ext.Component', {
            cls: 'hui-home-sec-count',
            hidden: !me.countText,
            html: Ext.String.htmlEncode(me.countText || '')
        });

        me.header = {
            titleAlign: 'left',
            cls: 'hui-home-sec-head',
            items: [me.countBadge]
        };

        // 动作放 tools 而不是 header.items：'->' 这类工具条简写在 Header 里不被解析，
        // 留下的非组件项会让后代的 down()/query() 直接抛异常；tools 天生右对齐。
        if (me.secActions && me.secActions.length) {
            me.header.tools = me.secActions.map(function (action) {
                return Ext.apply({
                    xtype: 'button',
                    cls: 'hui-home-sec-btn',
                    ui: 'default-toolbar',
                    scale: 'small'
                }, action);
            });
        }

        me.callParent(arguments);
    },

    setCountText: function (text) {
        text = text || '';
        if (this.countBadge && !this.countBadge.destroyed) {
            this.countBadge.setHtml(Ext.String.htmlEncode(text));
            this.countBadge.setHidden(!text);
        }
    }
});
