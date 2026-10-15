/**
 * 业务系统首页工作台基类。
 *
 * 基类负责全域一样的四块：系统公告、我的待办、常用功能、最近打开，以及刷新编排与状态提示；
 * 子类只声明域名、拉自己的快照，并通过 setOverview() 往「业务概览」槽里塞板块、setRisks() 喂异常提醒。
 *
 * 首页不出现 Ext.grid.Panel：这些内容都是「看一眼并决定去哪儿」，没有列、排序与选择语义。
 */
Ext.define('Hui.view.home.Workbench', {
    extend: 'Ext.panel.Panel',

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.home.AnnounceCarousel',
        'Hui.component.home.EntryList',
        'Hui.component.home.MetricTiles',
        'Hui.component.home.SectionPanel',
        'Hui.component.home.TileGrid',
        'Hui.util.Api',
        'Hui.util.HomePreferences',
        'Ext.window.Window'
    ],

    cls: 'hui-page hui-home',
    // 首页取件一律走 reference：down('#id') 会遍历 Ext.chart 的 axes/series，
    // 页面上只要有一张图，down 就抛 "a.getItemId is not a function"
    referenceHolder: true,
    border: false,
    bodyPadding: 0,
    scrollable: 'y',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    /** 域名，用于页头与问候 */
    domainName: '工作台',

    /** 公告取几条 */
    noticePageSize: 8,

    /** 待办列表取几条 */
    workItemPreview: 5,

    /** 自动刷新间隔，0 表示不自动；子类按快照的 refreshAfterSec 设定 */
    autoRefreshMs: 0,

    /** 指标/条目点击跳目标页时的兜底提示 */
    noPermissionText: '当前账号没有该页面的访问权限',

    toneColors: ['#157fcc', '#1e7b4d', '#9c6b18', '#b23a2e', '#3f51b5', '#8e44ad'],

    initComponent: function () {
        var me = this;

        me.dockedItems = [me.buildTopBar()];

        me.items = [
            {
                xtype: 'container',
                cls: 'hui-home-row',
                layout: { type: 'hbox', align: 'stretch' },
                margin: '10 10 0',
                items: [
                    Ext.apply({ flex: 1.5, margin: '0 8 0 0' }, me.buildAnnounceSection()),
                    Ext.apply({ flex: 1, margin: '0 0 0 8' }, me.buildTodoSection())
                ]
            },
            Ext.apply({ margin: '8 10 0' }, me.buildCommonSection()),
            {
                xtype: 'container',
                reference: 'overviewWrap',
                cls: 'hui-home-row',
                layout: { type: 'vbox', align: 'stretch' },
                margin: '8 10 0',
                items: [me.buildOverviewPlaceholder()]
            },
            {
                xtype: 'container',
                cls: 'hui-home-row',
                layout: { type: 'hbox', align: 'stretch' },
                margin: '8 10 12',
                items: [
                    Ext.apply({ flex: 1.5, margin: '0 8 0 0' }, me.buildRecentSection()),
                    Ext.apply({ flex: 1, margin: '0 0 0 8' }, me.buildRiskSection())
                ]
            }
        ];

        me.callParent(arguments);

        // 在别的页签打开页面时也要立刻看到，不等手动刷新
        Ext.globalEvents.on('huirecentmenu', me.onRecentMenuChange, me);
        me.on('afterrender', me.onFirstRender, me, { single: true });
    },

    onRecentMenuChange: function (systemCode) {
        if (systemCode === this.systemCode()) {
            this.loadRecentMenus();
        }
    },

    onFirstRender: function () {
        var me = this;

        me.loadCommonMenus();
        me.reload();
        me.startAutoRefresh();
    },

    // ============================== 页头 ==============================

    buildTopBar: function () {
        var me = this;

        return {
            xtype: 'toolbar',
            cls: 'hui-home-bar',
            dock: 'top',
            items: [
                {
                    xtype: 'component',
                    reference: 'greeting',
                    cls: 'hui-home-greeting',
                    html: me.greetingText()
                },
                {
                    xtype: 'component',
                    reference: 'asOf',
                    cls: 'hui-home-asof',
                    html: ''
                }
            ].concat(me.buildHeaderExtra(), [
                '->',
                {
                    xtype: 'component',
                    reference: 'state',
                    cls: 'hui-home-state',
                    html: ''
                },
                {
                    xtype: 'button',
                    reference: 'refreshBtn',
                    text: '刷新',
                    iconCls: 'x-fa fa-repeat',
                    handler: function () {
                        me.reload();
                    }
                }
            ])
        };
    },

    /** 子类往页头追加控件（ERP 的快照切换就挂在这里），默认无 */
    buildHeaderExtra: function () {
        return [];
    },

    greetingText: function () {
        var hour = new Date().getHours();
        var salute = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' :
            hour < 18 ? '下午好' : '晚上好';
        var name = Hui.util.Session.getName() || Hui.util.Session.getAccount() || '';

        return '<b>' + Ext.String.htmlEncode(salute) + '</b>　' +
            Ext.String.htmlEncode(name ? name + ' · ' + this.domainName : this.domainName);
    },

    setAsOf: function (text) {
        var cmp = this.lookupReference('asOf');

        if (cmp) {
            cmp.setHtml(text ? Ext.String.htmlEncode('数据截至 ' + text) : '');
        }
    },

    setState: function (text, tone) {
        var cmp = this.lookupReference('state');

        if (cmp) {
            cmp.setHtml(text ? Ext.String.htmlEncode(text) : '');
            cmp.removeCls(['hui-home-state--warn', 'hui-home-state--bad']);
            if (tone) {
                cmp.addCls('hui-home-state--' + tone);
            }
        }
    },

    // ============================== 系统公告 ==============================

    buildAnnounceSection: function () {
        var me = this;

        return {
            xtype: 'hui-home-section',
            reference: 'announceSec',
            title: '系统公告',
            countText: '',
            height: 190,
            secActions: [
                {
                    text: '公告管理',
                    tooltip: '打开公告管理页',
                    // 公告页挂在 OA 域，业务系统导航树里没有这个叶子时按钮点了只会弹"没有权限"，
                    // 而账号其实有权限，所以直接不显示。
                    hidden: !me.findLeafByCode('oa.notice'),
                    handler: function () {
                        me.openMenuByCode('oa.notice');
                    }
                }
            ],
            items: [{
                xtype: 'hui-home-announce',
                reference: 'announceCmp',
                listeners: {
                    announceclick: function (cmp, item) {
                        me.openNoticeDetail(item);
                    }
                }
            }]
        };
    },

    loadAnnouncements: function () {
        var me = this;

        return Hui.util.Api.request({
            url: 'admin/oa/notices?status=1&pageSize=' + me.noticePageSize + '&pageIndex=1'
        }).then(function (page) {
            var rows = (page && page.items) || [];

            me.announcements = rows.map(function (row, index) {
                return {
                    id: row.id,
                    tag: me.noticeTypeText(row.noticeType),
                    color: me.toneColors[index % me.toneColors.length],
                    title: row.title,
                    meta: Ext.String.format('{0}　发布', me.dateTimeText(row.publishAt || row.createdAt)) +
                        (row.readCount ? '　已读 ' + row.readCount : '') + (row.isTop ? '　置顶' : '')
                };
            });
            me.lookupReference('announceCmp').setData(me.announcements);
            me.lookupReference('announceSec').setCountText(me.announcements.length ? me.announcements.length + ' 条' : '');
        }).catch(function () {
            me.announcements = [];
            if (me.lookupReference('announceCmp')) {
                me.lookupReference('announceCmp').setData([]);
            }
        });
    },

    /** Core 的 noticeType 是自由字符串（SaveOaNoticeInput 只限长度），映射表外的一律原样显示 */
    noticeTypeText: function (type) {
        var map = { SYSTEM: '系统', GENERAL: '通知', POLICY: '制度', WARNING: '提醒', HOLIDAY: '假期' };

        return map[type] || type || '公告';
    },

    openNoticeDetail: function (item) {
        var me = this;
        var win;

        if (!item || !item.id) {
            return;
        }
        win = Ext.create('Ext.window.Window', {
            title: '公告详情',
            width: 640,
            height: 420,
            modal: true,
            layout: 'fit',
            bodyPadding: 0,
            html: '<div class="hui-home-notice-loading">正在加载正文…</div>'
        });
        win.show();

        Hui.util.Api.request({ url: 'admin/oa/notices/' + item.id })
            .then(function (detail) {
                win.setHtml(me.noticeDetailHtml(detail || item));
            })
            .catch(function (error) {
                win.setHtml('<div class="hui-home-notice-body">正文加载失败：' +
                    Ext.String.htmlEncode(error.title || '请求失败') + '</div>');
            });
    },

    noticeDetailHtml: function (detail) {
        var enc = Ext.String.htmlEncode;
        var body = String(detail.content || '').replace(/<br\s*\/?>/gi, '\n');

        body = enc(body.replace(/<[^>]+>/g, '')).replace(/\n/g, '<br>');

        return '<div class="hui-home-notice-body">' +
            '<div class="hui-home-notice-title">' + enc(detail.title || '') + '</div>' +
            '<div class="hui-home-notice-meta">' + enc(this.noticeTypeText(detail.noticeType)) +
            '　' + enc(this.dateTimeText(detail.publishAt || detail.createdAt)) +
            (detail.expireAt ? '　有效期至 ' + enc(this.dateText(detail.expireAt)) : '') + '</div>' +
            '<div class="hui-home-notice-content">' + body + '</div></div>';
    },

    // ============================== 我的待办 ==============================

    buildTodoSection: function () {
        var me = this;

        return {
            xtype: 'hui-home-section',
            reference: 'todoSec',
            title: '我的待办',
            countText: '',
            height: 190,
            secActions: [
                {
                    text: '打开待办',
                    tooltip: '打开我的待办页签',
                    handler: function () {
                        me.openWorkItemsTab();
                    }
                }
            ],
            items: [{
                xtype: 'hui-home-entries',
                reference: 'todoList',
                emptyText: '<div class="hui-home-entries-empty">没有待办事项</div>',
                listeners: {
                    entryclick: function () {
                        me.openWorkItemsTab();
                    }
                }
            }]
        };
    },

    loadWorkItems: function () {
        var me = this;

        return Promise.all([
            Hui.util.Api.request({ url: 'work-items/summary' }),
            Hui.util.Api.request({ url: 'work-items/pending?pageSize=' + me.workItemPreview + '&pageIndex=1' })
        ]).then(function (results) {
            var summary = results[0] || {};
            var rows = (results[1] && results[1].items) || [];

            me.lookupReference('todoList').setEntries(rows.map(function (row) {
                return {
                    color: row.isOverdue ? '#b23a2e' : row.priority === 'high' ? '#9c6b18' : '#157fcc',
                    primary: row.title,
                    secondary: row.summary || row.contextName || row.bizType,
                    meta: me.dueText(row)
                };
            }));
            me.lookupReference('todoSec').setCountText(me.workItemCountText(summary));
        }).catch(function () {
            if (me.lookupReference('todoSec')) {
                me.lookupReference('todoSec').setCountText('暂不可用');
            }
        });
    },

    workItemCountText: function (summary) {
        var total = summary.totalCount || 0;
        var overdue = summary.overdueCount || 0;

        return total ? total + ' 项' + (overdue ? ' · ' + overdue + ' 项超期' : '') : '无待办';
    },

    openWorkItemsTab: function () {
        var controller = this.shellController();

        if (controller) {
            controller.onOpenWorkItems();
        }
    },

    // ============================== 常用功能 ==============================

    buildCommonSection: function () {
        var me = this;

        return {
            xtype: 'hui-home-section',
            reference: 'commonSec',
            title: '常用功能',
            countText: '',
            maxHeight: 230,
            secActions: [
                {
                    reference: 'commonEditBtn',
                    text: '编辑',
                    tooltip: '进入编辑：可移除与调整顺序',
                    handler: function () {
                        me.toggleCommonEdit();
                    }
                },
                {
                    reference: 'commonAddBtn',
                    text: '添加',
                    tooltip: '从授权菜单里添加常用功能',
                    hidden: true,
                    handler: function () {
                        me.openMenuPicker();
                    }
                }
            ],
            items: [{
                xtype: 'hui-home-tiles',
                reference: 'commonTiles',
                margin: 6,
                listeners: {
                    tileclick: function (view, record) {
                        me.openCommonTile(record);
                    },
                    tileaction: function (view, action, index) {
                        me.onCommonAction(action, index);
                    }
                }
            }]
        };
    },

    loadCommonMenus: function () {
        var me = this;
        var stored = Hui.util.HomePreferences.getCommonMenus(me.systemCode());
        var available = me.leafMenus();
        var codes = {};

        Ext.each(available, function (menu) {
            codes[menu.code] = menu;
        });

        // 菜单权限收窄后，本地留下的 code 可能已经打不开，直接丢掉而不是显示灰卡
        me.commonMenus = stored.filter(function (item) {
            return codes[item.code];
        }).map(function (item) {
            return Ext.apply({}, item, codes[item.code]);
        });

        if (!me.commonMenus.length) {
            me.commonMenus = available.slice(0, 8);
        }
        me.lookupReference('commonTiles').setTiles(me.commonMenus.map(function (menu) {
            return {
                code: menu.code,
                name: menu.name,
                icon: menu.icon,
                path: Ext.isArray(menu.path) ? menu.path.join(' / ') : (menu.path || '')
            };
        }));
        me.lookupReference('commonSec').setCountText(me.commonMenus.length + ' / ' + Hui.util.HomePreferences.commonMax);
    },

    toggleCommonEdit: function () {
        var me = this;
        var tiles = me.lookupReference('commonTiles');

        me.commonEditing = !me.commonEditing;
        tiles.setEditable(me.commonEditing);
        me.lookupReference('commonAddBtn').setHidden(!me.commonEditing);
        me.lookupReference('commonEditBtn').setText(me.commonEditing ? '完成' : '编辑');
        if (!me.commonEditing) {
            Hui.util.HomePreferences.setCommonMenus(me.systemCode(), me.commonMenus.map(function (menu) {
                return Hui.util.HomePreferences.toEntry(menu, 0);
            }));
            Ext.toast('常用功能已保存到本机');
        }
    },

    onCommonAction: function (action, index) {
        var me = this;
        var list = me.commonMenus.slice();
        var moved;

        if (!list[index]) {
            return;
        }
        if (action === 'remove') {
            list.splice(index, 1);
        } else if (action === 'left' && index > 0) {
            moved = list.splice(index, 1)[0];
            list.splice(index - 1, 0, moved);
        } else if (action === 'right' && index < list.length - 1) {
            moved = list.splice(index, 1)[0];
            list.splice(index + 1, 0, moved);
        } else {
            return;
        }
        me.commonMenus = list;
        me.loadCommonTiles();
        Hui.util.HomePreferences.setCommonMenus(me.systemCode(), list.map(function (menu) {
            return Hui.util.HomePreferences.toEntry(menu, 0);
        }));
    },

    loadCommonTiles: function () {
        this.lookupReference('commonTiles').setTiles(this.commonMenus.map(function (menu) {
            return {
                code: menu.code,
                name: menu.name,
                icon: menu.icon,
                path: Ext.isArray(menu.path) ? menu.path.join(' / ') : (menu.path || '')
            };
        }));
        this.lookupReference('commonSec').setCountText(this.commonMenus.length + ' / ' + Hui.util.HomePreferences.commonMax);
    },

    openCommonTile: function (record) {
        var menu = record && this.findLeafByCode(record.get('code'));

        if (!menu) {
            Ext.toast(this.noPermissionText);
            return;
        }
        this.openMenu(menu);
    },

    /**
     * 菜单选择窗：搜索框 + 可添加菜单列表。窗内用 grid 不受「首页不出现 grid」的约束，
     * 这里的目的就是在一堆菜单里定位一个，列与过滤正是它需要的。
     */
    openMenuPicker: function () {
        var me = this;
        var picked = {};
        var store;
        var keyword;
        var grid;
        var win;

        Ext.each(me.commonMenus, function (menu) {
            picked[menu.code] = true;
        });

        store = Ext.create('Ext.data.Store', {
            fields: ['code', 'name', 'path'],
            data: me.leafMenus().filter(function (menu) {
                return !picked[menu.code];
            }).map(function (menu) {
                return {
                    code: menu.code,
                    name: menu.name,
                    path: Ext.isArray(menu.path) ? menu.path.join(' / ') : (menu.path || '')
                };
            })
        });

        keyword = Ext.create('Ext.form.field.Text', {
            flex: 1,
            emptyText: '按名称或路径过滤',
            selectOnFocus: true,
            listeners: {
                change: function (field, value) {
                    value = (value || '').trim();
                    if (!value) {
                        store.clearFilter();
                        return;
                    }
                    store.filterBy(function (record) {
                        return (record.get('name') + ' ' + record.get('path')).indexOf(value) > -1;
                    });
                }
            }
        });

        grid = Ext.create('Ext.grid.Panel', {
            store: store,
            columns: [
                { text: '菜单', dataIndex: 'name', renderer: Hui.util.GridCrud.qtip, width: 180 },
                { text: '菜单位置', dataIndex: 'path', flex: 1, renderer: Hui.util.GridCrud.qtip },
                {
                    text: '',
                    width: 60,
                    renderer: function () {
                        return '<span class="hui-home-picker-add">添加</span>';
                    }
                }
            ],
            listeners: {
                itemclick: function (view, record) {
                    var menu = me.findLeafByCode(record.get('code'));

                    if (!menu) {
                        return;
                    }
                    if (me.commonMenus.length >= Hui.util.HomePreferences.commonMax) {
                        Ext.toast('最多 ' + Hui.util.HomePreferences.commonMax + ' 个常用功能');
                        return;
                    }
                    me.commonMenus.push(menu);
                    me.loadCommonTiles();
                    win.close();
                }
            }
        });

        win = Ext.create('Ext.window.Window', {
            title: '添加常用功能',
            width: 560,
            height: 420,
            modal: true,
            layout: 'fit',
            items: [grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                items: [keyword]
            }]
        });
        win.show();
    },

    // ============================== 最近打开 ==============================

    buildRecentSection: function () {
        var me = this;

        return {
            xtype: 'hui-home-section',
            reference: 'recentSec',
            title: '最近打开',
            countText: '',
            height: 190,
            items: [{
                xtype: 'hui-home-entries',
                reference: 'recentList',
                emptyText: '<div class="hui-home-entries-empty">还没有记录，从左侧菜单或常用功能打开页面后自动记在这里</div>',
                listeners: {
                    entryclick: function (view, record) {
                        var menu = me.findLeafByCode(record.get('code'));

                        if (menu) {
                            me.openMenu(menu);
                        } else {
                            Ext.toast(me.noPermissionText);
                        }
                    }
                }
            }]
        };
    },

    loadRecentMenus: function () {
        var me = this;
        var list = Hui.util.HomePreferences.getRecentMenus(me.systemCode());

        me.lookupReference('recentList').setEntries(list.map(function (item, index) {
            return {
                color: me.toneColors[index % me.toneColors.length],
                primary: item.name,
                secondary: item.path,
                meta: me.agoText(item.visitedAt)
            };
        }));
        me.lookupReference('recentSec').setCountText(list.length ? list.length + ' 条' : '');
    },

    // ============================== 异常提醒与概览槽 ==============================

    buildRiskSection: function () {
        var me = this;

        return {
            xtype: 'hui-home-section',
            reference: 'riskSec',
            title: '异常与提醒',
            countText: '',
            height: 190,
            items: [{
                xtype: 'hui-home-entries',
                reference: 'riskList',
                emptyText: '<div class="hui-home-entries-empty">当前没有需要处理的异常</div>',
                listeners: {
                    entryclick: function (view, record) {
                        me.openRiskTarget(record);
                    }
                }
            }]
        };
    },

    /** 子类用快照的 risks 喂进来 */
    setRisks: function (risks, countText) {
        var me = this;
        var list = risks || [];

        me.risks = list;
        me.lookupReference('riskList').setEntries(list.map(function (risk) {
            return {
                ref: risk.code,
                color: risk.level === 'danger' ? '#b23a2e' : risk.level === 'warning' ? '#9c6b18' : '#157fcc',
                primary: risk.title + (risk.count ? '（' + risk.count + '）' : ''),
                secondary: risk.description,
                meta: me.levelText(risk.level)
            };
        }));
        me.lookupReference('riskSec').setCountText(countText || (list.length ? list.length + ' 项' : ''));
    },

    openRiskTarget: function (record) {
        var risk = record ? Ext.Array.findBy(this.risks || [], function (item) {
            return item.code === record.get('ref');
        }) : null;

        if (risk) {
            this.fireEvent('riskclick', this, risk);
        }
    },

    levelText: function (level) {
        return level === 'danger' ? '高' : level === 'warning' ? '关注' : '提示';
    },

    buildOverviewPlaceholder: function () {
        return {
            xtype: 'hui-home-section',
            reference: 'overviewPlaceholder',
            title: '业务概览',
            countText: '',
            height: 150,
            items: [{
                xtype: 'component',
                cls: 'hui-home-state',
                margin: 10,
                html: '业务概览数据准备中…'
            }]
        };
    },

    /** 子类把板块数组交给首页 */
    setOverview: function (sections) {
        var wrap = this.lookupReference('overviewWrap');
        var list = sections && sections.length ? sections : [this.buildOverviewPlaceholder()];

        wrap.removeAll(true);
        Ext.each(list, function (section, index) {
            wrap.add(Ext.apply({ margin: index ? '8 0 0' : '0' }, section));
        });
    },

    /** 子类没有概览数据时给一句人话，不留空白 */
    setOverviewMessage: function (text) {
        this.setOverview([{
            xtype: 'hui-home-section',
            title: '业务概览',
            countText: '',
            height: 110,
            items: [{
                xtype: 'component',
                cls: 'hui-home-state',
                margin: 10,
                html: Ext.String.htmlEncode(text)
            }]
        }]);
    },

    // ============================== 刷新编排 ==============================

    reload: function () {
        var me = this;
        var btn = me.lookupReference('refreshBtn');

        btn.setDisabled(true);
        me.setState('正在加载…');

        return Promise.all([
            me.loadAnnouncements(),
            me.loadWorkItems(),
            me.loadOverviewSafe()
        ]).then(function () {
            me.loadRecentMenus();
            me.setState('');
        }).catch(function (error) {
            me.setState(error.title || '部分数据加载失败，展示的是上一次结果', 'bad');
        }).finally(function () {
            if (btn && !btn.destroyed) {
                btn.setDisabled(false);
            }
        });
    },

    /** 概览由各域实现，基类要求它自己保证失败不抛：失败时保留上次结果 */
    loadOverviewSafe: function () {
        var me = this;

        try {
            return Promise.resolve(me.loadOverview()).catch(function () {
                me.setState('业务概览加载失败，展示的是上一次结果', 'warn');
            });
        } catch (e) {
            me.setOverviewMessage('业务概览暂不可用：' + (e.message || e));
            return Promise.resolve();
        }
    },

    loadOverview: function () {
        this.setOverviewMessage('该业务系统还没有接入概览数据');
        return Promise.resolve();
    },

    /** 可重复调用：快照的 refreshAfterSec 只有在拉到数据后才拿到，需要能改周期 */
    startAutoRefresh: function () {
        var me = this;

        if (me.refreshTimer) {
            clearInterval(me.refreshTimer);
            me.refreshTimer = null;
        }
        if (!me.autoRefreshMs) {
            return;
        }
        me.refreshTimer = Ext.interval(function () {
            if (me.destroyed) {
                return;
            }
            me.loadOverviewSafe().then(function () {
                me.loadRecentMenus();
            });
        }, me.autoRefreshMs);
    },

    // ============================== 外壳协作 ==============================

    shellController: function () {
        var main = Ext.ComponentQuery.query('app-main')[0];

        return main ? main.getController() : null;
    },

    systemCode: function () {
        var controller = this.shellController();

        return controller ? controller.businessSystemCode : '';
    },

    leafMenus: function () {
        var controller = this.shellController();

        return controller && controller.listLeafMenus ? controller.listLeafMenus() : [];
    },

    findLeafByCode: function (code) {
        return Ext.Array.findBy(this.leafMenus(), function (menu) {
            return menu.code === code;
        });
    },

    openMenu: function (menu) {
        var controller = this.shellController();

        if (!controller) {
            Ext.toast('页面导航暂不可用');
            return;
        }
        controller.openMenu(menu);
    },

    openMenuByCode: function (code) {
        var menu = this.findLeafByCode(code);

        if (!menu) {
            Ext.toast(this.noPermissionText);
            return false;
        }
        this.openMenu(menu);
        return true;
    },

    // ============================== 文本工具 ==============================

    dateTimeText: function (value) {
        var date = value ? new Date(value) : null;

        return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
    },

    dateText: function (value) {
        return value ? String(value).slice(0, 10) : '—';
    },

    /** 待办行的时间列：有截止时间就说超期多久或还剩多久，没有才退回创建时间 */
    dueText: function (item) {
        var due = item.dueAt ? new Date(item.dueAt).getTime() : 0;
        var diff;

        if (!due || isNaN(due)) {
            return '创建于 ' + this.agoText(item.createdAt);
        }
        diff = Date.now() - due;

        return diff > 0 ? '超期 ' + this.spanText(diff) : '剩 ' + this.spanText(-diff);
    },

    spanText: function (ms) {
        if (ms < 3600000) {
            return Math.max(1, Math.floor(ms / 60000)) + ' 分钟';
        }
        if (ms < 86400000) {
            return Math.floor(ms / 3600000) + ' 小时';
        }
        return Math.floor(ms / 86400000) + ' 天';
    },

    agoText: function (value) {
        var time = value ? (typeof value === 'number' ? value : new Date(value).getTime()) : 0;
        var diff;

        if (!time || isNaN(time)) {
            return '—';
        }
        diff = Math.max(0, Date.now() - time);
        if (diff < 60000) {
            return '刚刚';
        }
        if (diff < 3600000) {
            return Math.floor(diff / 60000) + ' 分钟前';
        }
        if (diff < 86400000) {
            return Math.floor(diff / 3600000) + ' 小时前';
        }
        return Math.floor(diff / 86400000) + ' 天前';
    },

    onDestroy: function () {
        var me = this;

        if (me.refreshTimer) {
            clearInterval(me.refreshTimer);
        }
        Ext.globalEvents.un('huirecentmenu', me.onRecentMenuChange, me);
        me.callParent(arguments);
    }
});
