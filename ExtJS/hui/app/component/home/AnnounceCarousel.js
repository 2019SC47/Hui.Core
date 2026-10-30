/**
 * 首页公告轮播：一次一条，圆点定位、左右翻页、5 秒自动播、悬停暂停、点击看详情。
 *
 * 只画一条而不是列 5 条：公告要读完一条才有意义，列成表就退化成列表页而首页放不下分页条。
 * 定时器挂在自己身上，销毁必须清掉，否则页签关掉后还在后台改 DOM。
 */
Ext.define('Hui.component.home.AnnounceCarousel', {
    extend: 'Ext.Component',
    alias: 'widget.hui-home-announce',

    cls: 'hui-home-announce',

    /** 自动播放间隔 */
    autoPlayMs: 6000,

    announcements: null,
    current: 0,

    initComponent: function () {
        var me = this;

        me.announcements = me.announcements || [];
        me.html = me.buildHtml();

        me.on('afterrender', me.bindEvents, me, { single: true });
        me.on('destroy', me.stopAutoPlay, me);

        me.callParent(arguments);
    },

    setData: function (list) {
        var me = this;

        // 公告是异步取的，响应可能晚于页签关闭；此时 destroy 事件已过，再 startAutoPlay 会留下无人清理的定时器
        if (me.destroyed) {
            return;
        }
        me.announcements = list || [];
        me.current = 0;
        me.update(me.buildHtml());
        me.applySlide();
        me.startAutoPlay();
    },

    bindEvents: function (cmp) {
        var me = this;

        cmp.getEl().on('click', function (e) {
            var nav = e.getTarget('.hui-home-announce-nav', 5);
            var dot = e.getTarget('.hui-home-announce-dot', 5);
            var slide = e.getTarget('.hui-home-announce-slide', 10);

            if (nav) {
                e.stopEvent();
                me.step(nav.getAttribute('data-action') === 'prev' ? -1 : 1);
                return;
            }
            if (dot) {
                e.stopEvent();
                me.goTo(parseInt(dot.getAttribute('data-idx'), 10) || 0);
                return;
            }
            if (slide) {
                e.stopEvent();
                me.fireEvent('announceclick', me, me.announcements[me.current]);
            }
        });
        cmp.getEl().on('mouseenter', me.stopAutoPlay, me);
        cmp.getEl().on('mouseleave', me.startAutoPlay, me);

        me.applySlide();
        me.startAutoPlay();
    },

    step: function (delta) {
        var len = (this.announcements || []).length;

        if (!len) {
            return;
        }
        this.goTo((this.current + delta + len) % len);
    },

    goTo: function (index) {
        var len = (this.announcements || []).length;

        if (!len) {
            return;
        }
        this.current = Math.max(0, Math.min(index, len - 1));
        this.applySlide();
        this.resetAutoPlay();
    },

    applySlide: function () {
        var me = this;
        var el = me.getEl();
        var track;

        if (!el) {
            return;
        }
        track = el.down('.hui-home-announce-track');
        if (track) {
            track.setStyle('transform', 'translateX(-' + me.current * 100 + '%)');
        }
        el.query('.hui-home-announce-dot').forEach(function (dot, i) {
            Ext.fly(dot)[i === me.current ? 'addCls' : 'removeCls']('hui-home-announce-dot--on');
        });
    },

    startAutoPlay: function () {
        var me = this;

        me.stopAutoPlay();
        if ((me.announcements || []).length < 2) {
            return;
        }
        me.autoTimer = Ext.interval(function () {
            if (me.destroyed) {
                return;
            }
            me.step(1);
        }, me.autoPlayMs);
    },

    stopAutoPlay: function () {
        if (this.autoTimer) {
            clearInterval(this.autoTimer);
            this.autoTimer = null;
        }
    },

    resetAutoPlay: function () {
        this.stopAutoPlay();
        this.startAutoPlay();
    },

    buildHtml: function () {
        var enc = Ext.String.htmlEncode;
        var list = this.announcements || [];
        var slides = '';
        var dots = '';

        Ext.each(list, function (item, index) {
            slides += '<div class="hui-home-announce-slide" data-idx="' + index + '">' +
                '<div class="hui-home-announce-tag" style="background:' + safeBg(item.color) + ';color:' + safeFg(item.color) + '">' +
                enc(item.tag || '公告') + '</div>' +
                '<div class="hui-home-announce-body">' +
                '<div class="hui-home-announce-title">' + enc(item.title || '') + '</div>' +
                '<div class="hui-home-announce-summary">' + enc(item.summary || '') + '</div>' +
                (item.meta ? '<div class="hui-home-announce-meta">' + enc(item.meta) + '</div>' : '') +
                '</div></div>';
            dots += '<button type="button" class="hui-home-announce-dot' + (index === 0 ? ' hui-home-announce-dot--on' : '') +
                '" data-idx="' + index + '" title="第 ' + (index + 1) + ' 条"></button>';
        });

        if (!list.length) {
            return '<div class="hui-home-announce-empty">暂无已发布公告</div>';
        }

        return '<button type="button" class="hui-home-announce-nav" data-action="prev" title="上一条">‹</button>' +
            '<div class="hui-home-announce-viewport"><div class="hui-home-announce-track">' + slides + '</div></div>' +
            '<button type="button" class="hui-home-announce-nav" data-action="next" title="下一条">›</button>' +
            '<div class="hui-home-announce-dots">' + dots + '</div>';

        function safeBg(color) {
            return /^#[0-9a-fA-F]{3,8}$/.test(color || '') ? color + '22' : '#eef3f8';
        }

        function safeFg(color) {
            return /^#[0-9a-fA-F]{3,8}$/.test(color || '') ? color : '#4a5a6a';
        }
    }
});
