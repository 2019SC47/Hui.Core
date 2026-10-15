Ext.define('Hui.view.game.Index', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.game-index',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window',
        'Ext.grid.plugin.CellEditing',
        'Ext.form.field.Date'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 游戏目录维护（Admin GET/GET{id}/save/sync-steam，community 域）。写法对齐 workflow/Applications。
    // 字段与 Core 的 GameAdminDto / GameAdminDetailDto / SaveGameAdminInput 逐条对齐。
    // Core 无 delete 端点：启停随 save.enabled；releaseDate 是 DateOnly；平台映射(platform/externalId)在弹窗内以可编辑子表格维护。
    initComponent: function () {
        var me = this,
            PLATFORMS = ['steam', 'gog', 'epic', 'nintendo', 'switch', 'ps', 'xbox', 'mobile'];

        function platformStore() {
            return {
                fields: ['value'],
                data: Ext.Array.map(PLATFORMS, function (code) {
                    return {value: code};
                })
            };
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '名称 / 英文名 / 开发商',
                selectOnFocus: true
            }),
            S_Platform = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: true,
                forceSelection: false,
                queryMode: 'local',
                displayField: 'value',
                valueField: 'value',
                emptyText: '平台',
                store: platformStore()
            }),
            S_Enabled = Ext.create('Ext.form.field.ComboBox', {
                width: 100,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'true', text: '启用'}, {value: 'false', text: '停用'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                platform: S_Platform.getValue() || '',
                enabled: S_Enabled.getValue() === undefined ? '' : S_Enabled.getValue()
            };
        }
        //#endregion

        //#region 加载失败提示
        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            margin: '0 0 12',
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

        //#region 主表
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'name', 'nameEn', 'developer', 'publisher', 'releaseDate', 'score', 'enabled',
                'followCount', 'lastSyncedAt', 'createdAt', 'updatedAt', 'platforms'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/games'),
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

        function formatSync(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '名称',
                dataIndex: 'name',
                width: 200,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    var en = record.get('nameEn');
                    return Ext.String.htmlEncode(value) + (en ? '<span class="hui-cell-sub">' +
                        Ext.String.htmlEncode(en) + '</span>' : '');
                })
            }, {
                text: '开发商',
                dataIndex: 'developer',
                width: 150,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '发行商',
                dataIndex: 'publisher',
                width: 140,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '发售日',
                dataIndex: 'releaseDate',
                width: 110,
                renderer: function (value) {
                    return value || '—';
                }
            }, {
                text: '评分',
                dataIndex: 'score',
                width: 70,
                align: 'center',
                renderer: function (value) {
                    return (value === null || value === undefined) ? '—' : Number(value).toFixed(1);
                }
            }, {
                text: '平台',
                dataIndex: 'platforms',
                width: 150,
                renderer: function (list) {
                    if (!list || !list.length) {
                        return '—';
                    }
                    return Ext.Array.map(list, function (p) {
                        return '<span class="hui-tag">' + Ext.String.htmlEncode(p.platform) + '</span>';
                    }).join(' ');
                }
            }, {
                text: '关注数',
                dataIndex: 'followCount',
                width: 80,
                align: 'center'
            }, {
                text: '最后同步',
                dataIndex: 'lastSyncedAt',
                width: 150,
                renderer: formatSync
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '操作', width: 130, menuDisabled: true,
                renderer: function (value, meta, record) {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="toggle">' + (record.get('enabled') ? '停用' : '启用') + '</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 编辑窗口
        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 72,
                    msgTarget: 'under'
                },
                items: [{
                    name: 'name',
                    fieldLabel: '名称',
                    allowBlank: false,
                    blankText: '请输入游戏名称',
                    maxLength: 256
                }, {
                    name: 'nameEn',
                    fieldLabel: '英文名',
                    maxLength: 256
                }, {
                    name: 'developer',
                    fieldLabel: '开发商',
                    maxLength: 256
                }, {
                    name: 'publisher',
                    fieldLabel: '发行商',
                    maxLength: 256
                }, {
                    xtype: 'datefield',
                    name: 'releaseDate',
                    fieldLabel: '发售日',
                    format: 'Y-m-d',
                    submitFormat: 'Y-m-d'
                }, {
                    xtype: 'numberfield',
                    name: 'score',
                    fieldLabel: '评分',
                    minValue: 0,
                    maxValue: 10,
                    decimalPrecision: 1,
                    step: 0.1,
                    value: 0,
                    allowBlank: false
                }, {
                    name: 'officialUrl',
                    fieldLabel: '官网',
                    maxLength: 1024
                }, {
                    name: 'cover',
                    fieldLabel: '封面URL',
                    maxLength: 1024
                }, {
                    name: 'banner',
                    fieldLabel: '横幅URL',
                    maxLength: 1024
                }, {
                    xtype: 'textareafield',
                    name: 'description',
                    fieldLabel: '简介',
                    height: 60
                }, {
                    xtype: 'combobox',
                    name: 'enabled',
                    fieldLabel: '状态',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: true, text: '启用'}, {value: false, text: '停用'}]
                    },
                    value: true
                }, {
                    xtype: 'hiddenfield',
                    name: 'forumBoardId'
                }, {
                    xtype: 'hiddenfield',
                    name: 'chatSessionId'
                }]
            };
        }

        function buildPlatformGrid(rows) {
            var store = Ext.create('Ext.data.Store', {
                fields: ['platform', 'externalId', 'url'],
                data: rows || []
            });

            return {
                xtype: 'gridpanel',
                title: '平台映射（同一平台下外部编号不能重复，外部编号也不能关联到其他游戏）',
                cls: 'hui-erp-grid',
                border: false,
                height: 170,
                store: store,
                plugins: {ptype: 'cellediting', clicksToEdit: 1},
                viewConfig: {deferEmptyText: false, emptyText: '无平台映射，点"添加平台"'},
                columns: [{
                    text: '平台', dataIndex: 'platform', width: 140,
                    editor: {
                        xtype: 'combo',
                        editable: true,
                        forceSelection: false,
                        queryMode: 'local',
                        displayField: 'value',
                        valueField: 'value',
                        store: platformStore()
                    }
                }, {
                    text: '外部编号', dataIndex: 'externalId', width: 200,
                    editor: {xtype: 'textfield', allowBlank: false}
                }, {
                    text: '链接', dataIndex: 'url', renderer: Hui.util.GridCrud.qtip, flex: 1,
                    editor: {xtype: 'textfield'}
                }],
                tbar: [{
                    text: '添加平台',
                    iconCls: 'x-fa fa-plus',
                    handler: function (button) {
                        button.up('gridpanel').getStore().add({platform: '', externalId: '', url: ''});
                    }
                }, '->', {
                    text: '删除选中',
                    iconCls: 'x-fa fa-trash',
                    handler: function (button) {
                        var g = button.up('gridpanel'),
                            sel = g.getSelectionModel().getSelection();
                        if (sel.length) {
                            g.getStore().remove(sel);
                        }
                    }
                }]
            };
        }

        function collectPlatforms(gridCmp) {
            var rows = [];
            gridCmp.getStore().each(function (rec) {
                rows.push({
                    platform: rec.get('platform'),
                    externalId: rec.get('externalId'),
                    url: rec.get('url')
                });
            });
            return rows;
        }

        // record 有值时先取详情（列表投影不含 description/officialUrl/community）；新增直接开空白窗
        function openEditor(record) {
            if (record) {
                Hui.util.Api.request({url: 'admin/games/' + record.get('id'), method: 'GET'})
                    .then(function (detail) {
                        showEditorWindow(detail, record.get('id'));
                    })
                    .catch(function (error) {
                        Ext.toast(error.title || '加载详情失败 (' + error.status + ')');
                    });
            } else {
                showEditorWindow(null, null);
            }
        }

        function showEditorWindow(detail, id) {
            var form = Ext.create(buildForm()),
                platformGrid = buildPlatformGrid(detail ? detail.platforms : []),
                win;

            win = Ext.create('Ext.window.Window', {
                title: detail ? '编辑游戏 · ' + Ext.String.htmlEncode(detail.name) : '新增游戏',
                width: 640,
                height: 560,
                modal: true,
                resizable: false,
                constrain: true,
                layout: {type: 'vbox', align: 'stretch'},
                items: [
                    Ext.apply(form, {flex: 1, border: false, bodyStyle: 'overflow:auto'}),
                    platformGrid
                ],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存',
                    handler: function (button) {
                        Save(win, id, button, form, platformGrid);
                    }
                }]
            });

            if (detail) {
                form.getForm().setValues({
                    name: detail.name,
                    nameEn: detail.nameEn,
                    developer: detail.developer,
                    publisher: detail.publisher,
                    releaseDate: detail.releaseDate ? new Date(detail.releaseDate) : null,
                    score: detail.score,
                    officialUrl: detail.officialUrl,
                    cover: detail.cover,
                    banner: detail.banner,
                    description: detail.description,
                    enabled: detail.enabled,
                    forumBoardId: detail.community ? detail.community.forumBoardId : null,
                    chatSessionId: detail.community ? detail.community.chatSessionId : null
                });
            }
            win.show();
        }

        function Save(win, id, button, form, platformGrid) {
            var basic = form.getForm(),
                values;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            values.id = id || null;
            values.platforms = collectPlatforms(platformGrid);
            values.forumBoardId = values.forumBoardId || null;
            values.chatSessionId = values.chatSessionId || null;
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/games/save',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('保存成功');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        // 启停走 save：先取详情再整行回传（只翻 enabled），避免列表投影缺 description/community 时被存空。
        function ToggleEnabled(record) {
            var next = !record.get('enabled');

            Hui.util.Api.request({url: 'admin/games/' + record.get('id'), method: 'GET'})
                .then(function (detail) {
                    return Hui.util.Api.request({
                        url: 'admin/games/save',
                        method: 'POST',
                        data: {
                            id: detail.id,
                            name: detail.name,
                            nameEn: detail.nameEn,
                            developer: detail.developer,
                            publisher: detail.publisher,
                            releaseDate: detail.releaseDate,
                            score: detail.score,
                            officialUrl: detail.officialUrl,
                            cover: detail.cover,
                            banner: detail.banner,
                            description: detail.description,
                            enabled: next,
                            forumBoardId: detail.community ? detail.community.forumBoardId : null,
                            chatSessionId: detail.community ? detail.community.chatSessionId : null
                        }
                    });
                })
                .then(function () {
                    Ext.toast(next ? '已启用' : '已停用');
                    ReloadGrid();
                })
                .catch(function (error) {
                    Ext.toast(error.title || '操作失败 (' + error.status + ')');
                    ReloadGrid();
                });
        }

        function SyncSteam() {
            Ext.Msg.confirm('同步 Steam 目录',
                '将触发从 Steam 拉取目录数据（外部动作）。确定继续？',
                function (choice) {
                    var button;
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({url: 'admin/games/sync-steam', method: 'POST', data: {}})
                        .then(function () {
                            Ext.toast('已发起同步');
                            ReloadGrid();
                        })
                        .catch(function (error) {
                            Ext.toast(error.title || '同步失败 (' + error.status + ')');
                        });
                });
        }
        //#endregion

        //#region 方法：查询
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage || 1);
        }

        function Reset() {
            S_Keyword.reset();
            S_Platform.reset();
            S_Enabled.reset();
            Search();
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else if (target.getAttribute('data-act') === 'toggle') {
                ToggleEnabled(record);
            }
        });
        //#endregion

        //#region 工具条与主面板
        var searchBtn = Ext.create('Ext.button.Button', {
                text: '查询',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: Search
            }),
            resetBtn = Ext.create('Ext.button.Button', {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: Reset
            }),
            addBtn = Ext.create('Ext.button.Button', {
                text: '新增游戏',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openEditor(null);
                }
            }),
            syncBtn = Ext.create('Ext.button.Button', {
                text: '同步 Steam',
                iconCls: 'x-fa fa-rotate',
                ui: 'default-toolbar',
                handler: SyncSteam
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Platform, S_Enabled, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: [addBtn, syncBtn]
            }],
            items: [m_grid]
        }];

        me.callParent(arguments);
    }
});
