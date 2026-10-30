Ext.define('Hui.view.oa.Notices', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-notices',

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

    // OA 公告治理（admin/oa/notices，business_system=oa）。写法对齐 erp 单据 / workflow/Applications。
    // 字段与 OaNoticeAdminDto/DetailDto、SaveOaNoticeInput 逐条对齐；status 0草稿/1已发布/2已下线。
    // 生命周期：save 只落草稿(新建)/改内容(保留状态)，发布/下线/删除走各自端点；已发布不可直接删（Core 403）。
    initComponent: function () {
        var me = this,
            STATUS_TEXT = {0: '草稿', 1: '已发布', 2: '已下线'},
            STATUS_TAG = {0: 'hui-tag-warn', 1: 'hui-tag-ok', 2: 'hui-tag-off'},
            NOTICE_TYPES = ['GENERAL', 'SYSTEM', 'HOLIDAY', 'POLICY'],
            TARGET_TYPES = ['ALL', 'DEPARTMENT', 'USER'],
            editorWin = null,
            actingId = null;

        function typeStore() {
            return {
                fields: ['value'],
                data: Ext.Array.map(NOTICE_TYPES, function (v) { return {value: v}; })
            };
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '公告标题',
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
                    data: [{value: '', text: '全部状态'}, {value: '0', text: '草稿'}, {value: '1', text: '已发布'}, {value: '2', text: '已下线'}]
                },
                value: ''
            }),
            S_Type = Ext.create('Ext.form.field.ComboBox', {
                width: 130,
                editable: true,
                forceSelection: false,
                queryMode: 'local',
                displayField: 'value',
                valueField: 'value',
                emptyText: '公告类型',
                store: typeStore()
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                status: S_Status.getValue() === undefined ? '' : S_Status.getValue(),
                noticeType: S_Type.getValue() || ''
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
            fields: ['id', 'title', 'noticeType', 'status', 'isTop', 'publishAt', 'expireAt', 'readCount', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/notices'),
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

        function formatTime(value) {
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
                text: '标题',
                dataIndex: 'title',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    return (record.get('isTop') ? '<span class="hui-tag hui-tag-warn">置顶</span> ' : '') +
                        Ext.String.htmlEncode(value);
                })
            }, {
                text: '类型',
                dataIndex: 'noticeType',
                width: 100
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (STATUS_TAG[value] || 'hui-tag-off') + '">' +
                        (STATUS_TEXT[value] || value) + '</span>';
                }
            }, {
                text: '发布时间',
                dataIndex: 'publishAt',
                width: 150,
                renderer: formatTime
            }, {
                text: '到期时间',
                dataIndex: 'expireAt',
                width: 150,
                renderer: formatTime
            }, {
                text: '阅读',
                dataIndex: 'readCount',
                width: 70,
                align: 'center'
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: formatTime
            }, {
                text: '操作', width: 150, menuDisabled: true,
                renderer: function (value, meta, record) {
                    var status = record.get('status'),
                        links = ['<a class="hui-link" data-act="edit">编辑</a>'];
                    if (status === 1) {
                        links.push('<a class="hui-link" data-act="offline">下线</a>');
                    } else {
                        links.push('<a class="hui-link" data-act="publish">发布</a>');
                        links.push('<a class="hui-link" data-act="delete">删除</a>');
                    }
                    return links.join('<span class="hui-col-sep">|</span>');
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 编辑窗口
        function buildTargetGrid(rows) {
            var store = Ext.create('Ext.data.Store', {
                fields: ['targetType', 'targetId'],
                data: rows || [{targetType: 'ALL', targetId: null}]
            });

            return {
                xtype: 'gridpanel',
                title: '可见范围（含 ALL 即全员；否则按部门/人员，需填目标 ID）',
                cls: 'hui-erp-grid',
                border: false,
                height: 150,
                store: store,
                plugins: {ptype: 'cellediting', clicksToEdit: 1},
                columns: [{
                    text: '范围类型', dataIndex: 'targetType', width: 160,
                    editor: {
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'value',
                        valueField: 'value',
                        store: {
                            fields: ['value'],
                            data: Ext.Array.map(TARGET_TYPES, function (v) { return {value: v}; })
                        }
                    }
                }, {
                    text: '目标（类型为"全部"时留空）', dataIndex: 'targetId', flex: 1,
                    renderer: function (value) {
                        return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                    },
                    editor: {xtype: 'textfield'}
                }],
                tbar: [{
                    text: '添加范围',
                    iconCls: 'x-fa fa-plus',
                    handler: function (button) {
                        button.up('gridpanel').getStore().add({targetType: 'USER', targetId: ''});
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

        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    anchor: '100%',
                    labelWidth: 72,
                    msgTarget: 'under'
                },
                items: [{
                    xtype: 'textfield',
                    name: 'title',
                    fieldLabel: '标题',
                    allowBlank: false,
                    blankText: '请输入公告标题',
                    maxLength: 200
                }, {
                    xtype: 'textareafield',
                    name: 'content',
                    fieldLabel: '正文',
                    allowBlank: false,
                    blankText: '请输入公告内容',
                    height: 110
                }, {
                    xtype: 'combobox',
                    name: 'noticeType',
                    fieldLabel: '类型',
                    editable: true,
                    forceSelection: false,
                    queryMode: 'local',
                    displayField: 'value',
                    valueField: 'value',
                    store: typeStore(),
                    value: 'GENERAL',
                    allowBlank: false,
                    blankText: '请输入公告类型',
                    maxLength: 30
                }, {
                    xtype: 'datefield',
                    name: 'expireAt',
                    fieldLabel: '到期时间',
                    format: 'Y-m-d',
                    submitFormat: 'Y-m-d'
                }, {
                    xtype: 'checkboxfield',
                    name: 'isTop',
                    fieldLabel: '置顶',
                    boxLabel: '在列表置顶显示'
                }]
            };
        }

        function collectTargets(targetGrid) {
            var rows = [];
            targetGrid.getStore().each(function (rec) {
                rows.push({targetType: rec.get('targetType'), targetId: rec.get('targetId') || null});
            });
            return rows;
        }

        // 编辑先取详情（列表投影不含 content/targets）；新增开空白窗
        function openEditor(record) {
            if (record) {
                Hui.util.Api.request({url: 'admin/oa/notices/' + record.get('id'), method: 'GET'})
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
            // 行内「编辑」是异步取详情后再开窗，双击会拿到两个响应；已开窗时只把现有窗提到前面
            if (editorWin && !editorWin.destroyed) {
                editorWin.toFront();
                return;
            }
            var form = Ext.create(buildForm()),
                targetGrid = buildTargetGrid(detail ? detail.targets : null),
                win;

            win = Ext.create('Ext.window.Window', {
                title: detail ? '编辑公告 · ' + Ext.String.htmlEncode(detail.title) : '新增公告',
                width: 620,
                height: 520,
                modal: true,
                resizable: false,
                constrain: true,
                layout: {type: 'vbox', align: 'stretch'},
                items: [
                    Ext.apply(form, {flex: 1, border: false, bodyStyle: 'overflow:auto'}),
                    targetGrid
                ],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存',
                    handler: function (button) {
                        Save(win, id, button, form, targetGrid);
                    }
                }]
            });

            if (detail) {
                form.getForm().setValues({
                    title: detail.title,
                    content: detail.content,
                    noticeType: detail.noticeType,
                    expireAt: detail.expireAt ? new Date(detail.expireAt) : null,
                    isTop: detail.isTop
                });
            }
            editorWin = win;
            win.on('destroy', function () {
                editorWin = null;
            });
            win.show();
        }

        function Save(win, id, button, form, targetGrid) {
            var basic = form.getForm(),
                values;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            values.id = id || null;
            values.expireAt = values.expireAt instanceof Date ? values.expireAt.toISOString() : (values.expireAt || null);
            values.targets = collectTargets(targetGrid);
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/oa/notices/save',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('保存成功（新建为草稿，需点"发布"推送）');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        // 发布/下线是状态流转，双击行内链接会发两次：第一次成功后 status 已变，
        // 第二次要么被拒要么把已发布又下线。按单据 id 挡住在途请求。
        function Publish(record) {
            if (actingId === record.get('id')) {
                return;
            }
            actingId = record.get('id');
            Hui.util.Api.request({url: 'admin/oa/notices/' + record.get('id') + '/publish', method: 'POST', data: {}})
                .then(function () {
                    actingId = null;
                    Ext.toast('已发布');
                    ReloadGrid();
                })
                .catch(function (error) {
                    actingId = null;
                    Ext.toast(error.title || '发布失败 (' + error.status + ')');
                });
        }

        function Offline(record) {
            if (actingId === record.get('id')) {
                return;
            }
            actingId = record.get('id');
            Hui.util.Api.request({url: 'admin/oa/notices/' + record.get('id') + '/offline', method: 'POST', data: {}})
                .then(function () {
                    actingId = null;
                    Ext.toast('已下线');
                    ReloadGrid();
                })
                .catch(function (error) {
                    actingId = null;
                    Ext.toast(error.title || '下线失败 (' + error.status + ')');
                });
        }

        function Remove(record) {
            Ext.Msg.confirm('删除公告',
                '确定删除「' + Ext.String.htmlEncode(record.get('title')) + '」？该操作不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    if (actingId === record.get('id')) {
                        return;
                    }
                    actingId = record.get('id');
                    Hui.util.Api.request({url: 'admin/oa/notices/' + record.get('id'), method: 'DELETE'})
                        .then(function () {
                            Ext.toast('已删除');
                            ReloadGrid();
                        })
                        .catch(function (error) {
                            Ext.toast(error.title || '删除失败 (' + error.status + ')');
                        })
                        .finally(function () {
                            actingId = null;
                        });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10),
                act;

            if (!target) {
                return;
            }
            act = target.getAttribute('data-act');
            if (act === 'edit') {
                openEditor(record);
            } else if (act === 'publish') {
                Publish(record);
            } else if (act === 'offline') {
                Offline(record);
            } else if (act === 'delete') {
                Remove(record);
            }
        });
        //#endregion

        //#region 查询方法
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage || 1);
        }

        function Reset() {
            S_Keyword.reset();
            S_Status.reset();
            S_Type.reset();
            Search();
        }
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
                text: '新增公告',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openEditor(null);
                }
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Status, S_Type, searchBtn, resetBtn]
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
                items: [addBtn]
            }],
            items: [m_grid]
        }];

        me.callParent(arguments);
    }
});
