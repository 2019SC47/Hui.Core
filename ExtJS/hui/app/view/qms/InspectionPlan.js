/**
 * QMS 检验方案维护：分页列表 + 弹窗内头/行编辑。
 * 契约 Core InspectionAdminController（api/v1/admin/qms，权限 qms.inspection.manage）：
 * 方案编辑必须提交完整行数组（服务端按数组顺序生成行号），并携带详情实查的 expectedRevision 条件更新；
 * 不能重复引用同一检验项目、不能引用停用项目、验收标准必填、单方案最多 500 行。
 * 本片方案是可维护基础配置，没有发布/冻结状态；IQC 任务、结果与放行另属后续切片，页面不建对应入口。
 */
Ext.define('Hui.view.qms.InspectionPlan', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.qms-inspection-plan',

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
        'Ext.grid.plugin.CellEditing'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            MAX_LINES = 500,
            detailToken = 0;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '方案编码 / 名称',
                selectOnFocus: true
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
                enabled: S_Enabled.getValue() || ''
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
            pageSize: 20,
            fields: ['id', 'code', 'name', 'enabled', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/qms/inspection-plans'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
            },
            listeners: {
                beforeload: function (store) {
                    var search = GetSearch();

                    delete store.proxy.extraParams.enabled;
                    if (search.enabled !== '') {
                        store.proxy.extraParams.enabled = search.enabled;
                    }
                    store.proxy.extraParams.keyword = search.keyword;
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

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载检验方案',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '方案编码', dataIndex: 'code', width: 160
            }, {
                text: '方案名称', dataIndex: 'name', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '状态', dataIndex: 'enabled', width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '版本', dataIndex: 'revision', width: 60, align: 'center'
            }, {
                text: '操作', width: 80, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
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
            S_Enabled.reset();
            Search();
        }

        // 检验项目候选只列启用项：服务端拒绝引用停用项目，下拉里直接不给
        function createItemOptionStore() {
            return Ext.create('Ext.data.JsonStore', {
                pageSize: 20,
                fields: ['id', 'code', 'name', 'measurementType', 'unit', 'enabled'],
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl('admin/qms/inspection-items'),
                    pageParam: 'pageIndex',
                    startParam: null,
                    limitParam: 'pageSize',
                    sortParam: null,
                    directionParam: null,
                    groupParam: null,
                    noCache: true,
                    extraParams: {enabled: 'true'},
                    reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
                }
            });
        }

        function itemListTpl() {
            return {
                getInnerTpl: function () {
                    return '<div>{name}<span class="hui-cell-sub">　{code}</span></div>';
                }
            };
        }

        function lineStore(lines) {
            return Ext.create('Ext.data.JsonStore', {
                fields: ['inspectionItemId', 'itemCode', 'itemName', 'measurementType', 'unit',
                    'itemEnabled', 'acceptanceCriteria', 'isRequired'],
                data: Ext.Array.map(lines || [], function (line) {
                    return {
                        inspectionItemId: line.inspectionItemId,
                        itemCode: line.itemCode,
                        itemName: line.itemName,
                        measurementType: line.measurementType,
                        unit: line.unit,
                        itemEnabled: line.itemEnabled,
                        acceptanceCriteria: line.acceptanceCriteria,
                        isRequired: line.isRequired !== false
                    };
                })
            });
        }

        function openEditor(record) {
            var isEdit = !!record,
                token = ++detailToken;

            if (!isEdit) {
                buildWindow(null, []);
                return;
            }
            // 列表投影不带行明细，编辑必须回查详情拿完整行与最新 revision
            Hui.util.Api.request({url: 'admin/qms/inspection-plans/' + record.get('id')}).then(function (detail) {
                // 连续点不同方案时，先发出的旧详情不能覆盖最后一次打开的弹窗
                if (token !== detailToken) {
                    return;
                }
                buildWindow(detail, detail.lines || []);
            }, function (error) {
                if (token !== detailToken) {
                    return;
                }
                Ext.toast(error.title || '加载方案明细失败 (' + error.status + ')');
            });
        }

        function buildWindow(detail, lines) {
            var isEdit = !!detail,
                form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 12,
                    border: false,
                    defaults: {xtype: 'textfield', anchor: '100%', labelWidth: 76, msgTarget: 'under'},
                    items: [{
                        name: 'code',
                        fieldLabel: '方案编码',
                        allowBlank: false,
                        maxLength: 50,
                        blankText: '请填写方案编码'
                    }, {
                        name: 'name',
                        fieldLabel: '方案名称',
                        allowBlank: false,
                        maxLength: 200,
                        blankText: '请填写方案名称'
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
                    }]
                }),
                store = lineStore(lines),
                lineGrid,
                win;

            lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                sortableColumns: false,
                flex: 1,
                width: '100%',
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                store: store,
                viewConfig: {deferEmptyText: false, emptyText: '还没有方案行，点"新增行"', stripeRows: true},
                columns: [{
                    text: '#', width: 44, align: 'center',
                    renderer: function (value, meta, rec, rowIndex) {
                        return rowIndex + 1;
                    }
                }, {
                    text: '检验项目', dataIndex: 'inspectionItemId', width: 220,
                    renderer: Hui.util.GridCrud.qtipOf(function (value, meta, rec) {
                        var name = rec.get('itemName') || '—',
                            code = rec.get('itemCode'),
                            disabled = rec.get('itemEnabled') === false;

                        return Ext.String.htmlEncode(name) +
                            (code ? ' <span class="hui-cell-sub">' + Ext.String.htmlEncode(code) + '</span>' : '') +
                            (disabled ? ' <span class="hui-tag hui-tag-off">已停用</span>' : '');
                    }),
                    editor: {
                        xtype: 'combobox',
                        store: createItemOptionStore(),
                        queryMode: 'remote',
                        queryParam: 'keyword',
                        minChars: 0,
                        queryDelay: 250,
                        forceSelection: true,
                        typeAhead: false,
                        displayField: 'name',
                        valueField: 'id',
                        listConfig: itemListTpl(),
                        listeners: {
                            select: function (combo, recs) {
                                var ctx = lineGrid.findPlugin('cellediting').context,
                                    item = recs[0];

                                if (!ctx || !item) {
                                    return;
                                }
                                // 选中项目后把编码/类型/单位带进行，服务端返回的详情也是同样的快照字段
                                ctx.record.set({
                                    itemCode: item.get('code'),
                                    itemName: item.get('name'),
                                    measurementType: item.get('measurementType'),
                                    unit: item.get('unit'),
                                    itemEnabled: item.get('enabled')
                                });
                            }
                        }
                    }
                }, {
                    text: '类型', dataIndex: 'measurementType', width: 70, align: 'center',
                    renderer: function (value) {
                        return Ext.String.htmlEncode(value === 'quantitative' ? '定量' : (value === 'qualitative' ? '定性' : '—'));
                    }
                }, {
                    text: '单位', dataIndex: 'unit', width: 70,
                    renderer: function (value) {
                        return value ? Ext.String.htmlEncode(value) : '—';
                    }
                }, {
                    text: '验收标准', dataIndex: 'acceptanceCriteria', flex: 1,
                    renderer: Hui.util.GridCrud.qtip,
                    editor: {xtype: 'textfield', maxLength: 1000}
                }, {
                    xtype: 'checkcolumn', text: '必检', dataIndex: 'isRequired', width: 60, align: 'center'
                }]
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑检验方案 · ' + Ext.String.htmlEncode(detail.code) : '新增检验方案',
                width: 860,
                height: 540,
                modal: true,
                constrain: true,
                layout: {type: 'vbox', align: 'stretch'},
                items: [form, lineGrid, {
                    xtype: 'toolbar',
                    items: [{
                        text: '新增行',
                        iconCls: 'x-fa fa-plus',
                        handler: function () {
                            if (lineGrid.getStore().getCount() >= MAX_LINES) {
                                Ext.toast('单方案最多 ' + MAX_LINES + ' 行');
                                return;
                            }
                            lineGrid.getStore().insert(0, {
                                inspectionItemId: null,
                                acceptanceCriteria: '',
                                isRequired: true
                            });
                        }
                    }, {
                        text: '删除选中行',
                        iconCls: 'x-fa fa-trash',
                        handler: function () {
                            var selected = lineGrid.getSelectionModel().getSelection();

                            if (!selected.length) {
                                Ext.toast('先勾选要删除的方案行');
                                return;
                            }
                            lineGrid.getStore().remove(selected);
                        }
                    }]
                }],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存',
                    handler: function (button) {
                        Save(win, detail, button, form, lineGrid);
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    code: detail.code,
                    name: detail.name,
                    enabled: detail.enabled
                });
            }

            win.show();
        }

        function Save(win, detail, button, form, lineGrid) {
            var basic = form.getForm(),
                editing = lineGrid.findPlugin('cellediting'),
                values,
                rows = [],
                seen = {},
                duplicate = null,
                invalidRow = 0;

            if (!basic.isValid()) {
                return;
            }
            if (editing && editing.editing) {
                editing.completeEdit();
            }
            values = basic.getValues();

            // 与服务端校验同口径先挡一次：项目必选、验收标准必填、同一项目不得重复
            lineGrid.getStore().each(function (line) {
                var itemId = line.get('inspectionItemId'),
                    criteria = (line.get('acceptanceCriteria') || '').trim();

                if (!itemId || !criteria) {
                    if (!invalidRow) {
                        invalidRow = lineGrid.getStore().indexOf(line) + 1;
                    }
                    return;
                }
                if (criteria.length > 1000) {
                    if (!invalidRow) {
                        invalidRow = lineGrid.getStore().indexOf(line) + 1;
                    }
                    return;
                }
                if (seen[itemId]) {
                    duplicate = line.get('itemName') || line.get('itemCode') || itemId;
                    return;
                }
                seen[itemId] = true;
                rows.push({
                    inspectionItemId: itemId,
                    acceptanceCriteria: criteria,
                    isRequired: line.get('isRequired') !== false
                });
            });

            if (invalidRow) {
                Ext.toast('第 ' + invalidRow + ' 行还没选检验项目或验收标准为空');
                return;
            }
            if (duplicate) {
                Ext.toast('检验项目「' + Ext.String.htmlEncode(String(duplicate)) + '」在方案里重复了');
                return;
            }
            if (!rows.length) {
                Ext.toast('方案至少需要一行检验项目');
                return;
            }

            button.setDisabled(true).setText('保存中...');
            Hui.util.Api.request({
                url: 'admin/qms/inspection-plans/save',
                method: 'POST',
                data: {
                    id: detail ? detail.id : null,
                    // 编辑必须带详情版本号；新增不带
                    expectedRevision: detail ? detail.revision : null,
                    code: (values.code || '').trim(),
                    name: (values.name || '').trim(),
                    enabled: values.enabled,
                    lines: rows
                }
            }).then(function () {
                Ext.toast('保存成功');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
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
                text: '新增方案',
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
            items: [S_Keyword, S_Enabled, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                items: [addBtn]
            }]
        }];

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            }
        });
        m_grid.on('rowdblclick', function (grid, record) {
            openEditor(record);
        });

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!m_store.getCount()) {
                Search();
            }
        });
    }
});
