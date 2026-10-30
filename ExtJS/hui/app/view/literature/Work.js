/**
 * 小说作品治理：对齐 Core `LiteratureAdminController` 的 works / chapters 两组端点。
 * 管理端只做违规处置与恢复：`LiteratureStatuses.CanAdminTransition` 仅允许 已发布(1) ↔ 已下架(2)，
 * 草稿(0) 作品与章节一律拒绝变更（Core 的守卫先判状态有效性、再找对象、最后判流转），所以页面不给草稿行出按钮。
 * 两个处置端点都要求理由（[Required, MinLength(2), MaxLength(500)]），所以弹窗里理由是必填且限 2–500 字。
 * Core 没有作品/章节的创建、编辑、删除端点（那是作者端能力），页面因此没有新增与删除入口，不是漏做。
 * 分类是等值匹配且 Core 没有分类候选端点，所以分类格是精确输入而不是下拉。
 * 权限按 Core 的 ApiActionSyncService 分档：读取要 `literature.manage`，两组 /status 处置要 `literature.audit`。
 */
Ext.define('Hui.view.literature.Work', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.literature-work',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.util.UserNames',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: 'border',

    initComponent: function () {
        var me = this,
            currentWork = null,
            chapterTicket = 0,
            statusMap = {
                0: { text: '草稿', cls: 'hui-tag-off' },
                1: { text: '已发布', cls: 'hui-tag-ok' },
                2: { text: '已下架', cls: 'hui-tag-off' }
            };

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 180,
                emptyText: '书名 / 简介',
                selectOnFocus: true
            }),
            S_Category = Ext.create('Hui.component.ClearText', {
                width: 130,
                emptyText: '分类（精确）',
                selectOnFocus: true
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部状态' }, { value: '0', text: '草稿' },
                        { value: '1', text: '已发布' }, { value: '2', text: '已下架' }]
                },
                value: ''
            }),
            S_Author = Hui.util.UserNames.combo({
                width: 190,
                emptyText: '全部作者'
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                categoryName: (S_Category.getValue() || '').trim(),
                status: S_Status.getValue() || '',
                authorId: S_Author.getValue() || ''
            };
        }
        //#endregion

        //#region 加载失败提示
        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            dock: 'top',
            listeners: {
                element: 'el',
                click: function (event, target) {
                    if (target && target.getAttribute('data-action') === 'retry') {
                        event.preventDefault();
                        ReloadGrid();
                    }
                }
            }
        });

        function showLoadError(error) {
            loadErrorCmp.setHtml('<i class="x-fa fa-triangle-exclamation"></i>' +
                Ext.String.htmlEncode(error.title || '请求失败 (' + error.status + ')') +
                (error.traceId ? ' · traceId ' + Ext.String.htmlEncode(error.traceId) : '') +
                '<a class="hui-link" href="#" data-action="retry">重试</a>');
            loadErrorCmp.show();
        }

        function hideLoadError() {
            loadErrorCmp.hide();
        }
        //#endregion

        //#region 主表：作品
        // Core 固定 CreatedAt 倒序且没有排序入参，所以列排序关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 50,
            fields: ['id', 'authorId', 'authorAccount', 'authorName', 'title', 'summary', 'categoryName',
                'status', 'totalWords', 'chapterCount', 'viewCount', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/literature/works'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {
                    type: 'json',
                    rootProperty: 'data.items',
                    totalProperty: 'data.totalCount'
                }
            },
            listeners: {
                beforeload: function (store) {
                    Ext.apply(store.proxy.extraParams, GetSearch());
                },
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation));
                }
            }
        });

        function dateText(value) {
            return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
        }

        function statusText(value) {
            var item = statusMap[value];

            return item ? '<span class="hui-tag ' + item.cls + '">' + item.text + '</span>' +
                '<span class="hui-cell-sub"> ' + value + '</span>' : '<span class="hui-cell-sub">' + value + '</span>';
        }

        // 处置只允许 1↔2，草稿行没有可做的动作，就不出按钮
        function actionLinks(status) {
            // 两组 /status 端点都要 literature.audit（110 只给 SYSTEM_ADMIN、CONTENT_ADMIN），
            // 只有菜单权限 literature.manage 的角色点了只拿到 403，所以也不出链接
            if (!can('literature.audit')) {
                return '<span class="hui-cell-sub">无治理权限</span>';
            }
            if (status === 1) {
                return '<a class="hui-link" data-act="hide">下架</a>';
            }
            if (status === 2) {
                return '<a class="hui-link" data-act="show">恢复</a>';
            }
            return '<span class="hui-cell-sub">草稿不可处置</span>';
        }

        function can(code) {
            return !!(window.AppPermissions && window.AppPermissions.can(code));
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            region: 'center',
            cls: 'hui-erp-grid',
            border: false,
            margin: '0 6 6 0',
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            store: m_store,
            selModel: { mode: 'SINGLE' },
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载作品',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '书名',
                dataIndex: 'title',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '分类',
                dataIndex: 'categoryName',
                width: 90,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                }
            }, {
                text: '作者',
                dataIndex: 'authorName',
                width: 150,
                renderer: function (value, meta, record) {
                    var account = record.get('authorAccount');

                    // 作者账号已删除时 Core 的两个字段都是空串
                    if (!value && !account) {
                        return '<span class="hui-cell-sub">账号已删除</span>';
                    }
                    return Ext.String.htmlEncode(account && account !== value ? value + '（' + account + '）' : value);
                }
            }, {
                xtype: 'numbercolumn',
                text: '章节',
                dataIndex: 'chapterCount',
                width: 68,
                align: 'right',
                format: '0'
            }, {
                xtype: 'numbercolumn',
                text: '字数',
                dataIndex: 'totalWords',
                width: 90,
                align: 'right',
                format: '0,000'
            }, {
                xtype: 'numbercolumn',
                text: '阅读',
                dataIndex: 'viewCount',
                width: 90,
                align: 'right',
                format: '0,000'
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 96,
                renderer: statusText
            }, {
                text: '更新',
                dataIndex: 'updatedAt',
                width: 130,
                renderer: dateText
            }, {
                text: '操作',
                width: 92,
                menuDisabled: true,
                renderer: function (value, meta, record) {
                    return actionLinks(record.get('status'));
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_Keyword, S_Category, S_Status, S_Author, Ext.create('Ext.button.Button', {
                    text: '查询',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: Search
                }), Ext.create('Ext.button.Button', {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: Reset
                }), '->', Ext.create('Ext.button.Button', {
                    text: '重载',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: ReloadGrid
                })]
            }, loadErrorCmp]
        });
        //#endregion

        //#region 从表：章节
        var s_store = Ext.create('Ext.data.JsonStore', {
            fields: ['id', 'workId', 'volumeId', 'volumeTitle', 'volumeSort', 'title', 'sortOrder',
                'wordCount', 'status', 'publishedAt']
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            title: '章节',
            region: 'south',
            split: true,
            height: 260,
            minHeight: 140,
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 's_grid' }],
            store: s_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '点选上方作品后加载它的章节',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '卷',
                dataIndex: 'volumeTitle',
                width: 150,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                }
            }, {
                text: '章节',
                dataIndex: 'title',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                xtype: 'numbercolumn',
                text: '序号',
                dataIndex: 'sortOrder',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                xtype: 'numbercolumn',
                text: '字数',
                dataIndex: 'wordCount',
                width: 90,
                align: 'right',
                format: '0,000'
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 96,
                renderer: statusText
            }, {
                text: '发布',
                dataIndex: 'publishedAt',
                width: 130,
                renderer: dateText
            }, {
                text: '操作',
                width: 92,
                menuDisabled: true,
                renderer: function (value, meta, record) {
                    return actionLinks(record.get('status'));
                }
            }]
        });

        // 章节是裸数组（Core 的 GetChaptersAsync 不分页），卷行被删掉的章节读不出来
        function LoadChapters(workId) {
            var ticket = ++chapterTicket;

            if (!workId) {
                s_store.removeAll();
                return;
            }
            Hui.util.Api.request({
                url: 'admin/literature/works/' + encodeURIComponent(workId) + '/chapters',
                method: 'GET'
            }).then(function (list) {
                // 慢网下快速切换作品时，早先作品的响应不能顶掉当前选中作品的章节
                if (ticket !== chapterTicket) {
                    return;
                }
                s_store.loadData(list || []);
            }).catch(function (error) {
                if (ticket !== chapterTicket) {
                    return;
                }
                s_store.removeAll();
                Ext.toast(error.title || '章节加载失败 (' + error.status + ')');
            });
        }
        //#endregion

        //#region 处置弹窗
        // 状态迁移只能 1↔2，理由进 Core 的 [Required, MinLength(2), MaxLength(500)]
        function openStatusDialog(target, toStatus) {
            var fromStatus = target.status,
                form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    defaults: { anchor: '100%', labelWidth: 76, msgTarget: 'under' },
                    items: [{
                        xtype: 'displayfield',
                        fieldLabel: target.kind === 'work' ? '作品' : '章节',
                        value: Ext.String.htmlEncode(target.name)
                    }, {
                        xtype: 'displayfield',
                        fieldLabel: '状态迁移',
                        value: Ext.String.htmlEncode(statusMap[fromStatus].text + '（' + fromStatus + '） → ' +
                            statusMap[toStatus].text + '（' + toStatus + '）')
                    }, {
                        xtype: 'textarea',
                        name: 'reason',
                        fieldLabel: '处置原因',
                        allowBlank: false,
                        blankText: '必须写明原因。',
                        minLength: 2,
                        maxLength: 500,
                        height: 80,
                        emptyText: '写明为什么下架或恢复，这条会永久留在处置历史。'
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        cls: 'hui-cell-sub',
                        value: target.kind === 'work'
                            ? '下架会把作品从搜索索引移除，恢复会重新入库；草稿作品管理端不能上线。'
                            : '章节状态变化后，Core 会按"已发布章节"重算该作品的字数与章节数。'
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: (toStatus === 2 ? '下架' : '恢复') + (target.kind === 'work' ? '作品' : '章节'),
                width: 480,
                modal: true,
                resizable: false,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '提交',
                    ui: 'default',
                    handler: function () {
                        var values = form.getValues();

                        if (!form.isValid()) {
                            return;
                        }
                        Hui.util.Api.request({
                            url: target.endpoint,
                            method: 'POST',
                            data: { status: toStatus, reason: values.reason.trim() }
                        }).then(function () {
                            win.destroy();
                            Ext.toast(toStatus === 2 ? '已下架' : '已恢复');
                            if (target.kind === 'work') {
                                ReloadGrid();
                            } else {
                                ReloadAfterChapter();
                            }
                        }).catch(function (error) {
                            Ext.toast(error.title || '处置失败 (' + error.status + ')');
                        });
                    }
                }, {
                    text: '取消',
                    handler: function () {
                        win.destroy();
                    }
                }]
            });

            win.show();
        }
        //#endregion

        //#region 各种方法
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_Keyword.reset();
            S_Category.reset();
            S_Status.reset();
            S_Author.reset();
            Search();
        }

        // 处置章节会触发 Core 重算该作品的字数与章节数（父行也在显示这两列），所以两张表都要刷新且保住选中行
        function ReloadAfterChapter() {
            var workId = currentWork && currentWork.get('id');

            LoadChapters(workId);
            m_store.load({
                callback: function () {
                    var record = workId ? m_store.findRecord('id', workId) : null;

                    // 第三参抑制 selectionchange，否则章节列表会被再拉一遍
                    if (record) {
                        m_grid.getSelectionModel().select(record, false, true);
                    }
                }
            });
        }

        // 主表与从表的操作列都是文字链接，各自按 data-act 分派
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            openStatusDialog({
                kind: 'work',
                name: record.get('title'),
                status: record.get('status'),
                endpoint: 'admin/literature/works/' + record.get('id') + '/status'
            }, target.getAttribute('data-act') === 'hide' ? 2 : 1);
        });

        s_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            openStatusDialog({
                kind: 'chapter',
                name: record.get('volumeTitle') + ' / ' + record.get('title'),
                status: record.get('status'),
                endpoint: 'admin/literature/chapters/' + record.get('id') + '/status'
            }, target.getAttribute('data-act') === 'hide' ? 2 : 1);
        });

        m_grid.on('selectionchange', function (selModel, selected) {
            currentWork = selected.length ? selected[0] : null;
            s_grid.setTitle(currentWork ? '章节 · ' + currentWork.get('title') : '章节');
            LoadChapters(currentWork && currentWork.get('id'));
        });
        //#endregion

        me.items = [m_grid, s_grid];

        me.callParent(arguments);

        me.on('afterRender', function () {
            Hui.util.UserNames.fillCombo(S_Author);
        }, me, { single: true });
    }
});
