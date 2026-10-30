/**
 * 采购请购单：查询条 + 主表（服务端分页）+ 弹窗编辑（单据头 + 明细行内编辑）。
 * 字段与 Core 的 ErpDocumentListDto / ErpPurchaseRequestDetailDto / SaveErpPurchaseRequestInput 对齐。
 * Core 的请购没有删除与提交端点（审批走 Workflow V2，尚未接线），操作列只给"编辑"。
 */
Ext.define('Hui.view.erp.purchase.Request', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-purchase-request',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            projectCandidates = [],
            deptCandidates = [],
            materialMap = {},
            materialCandidates = [],
            candidateError = {};

        var STATUS_TEXT = {
            DRAFT: '草稿',
            APPROVED: '已批准'
        };

        function renderStatus(value) {
            return '<span class="hui-tag ' + (value === 'DRAFT' ? 'hui-tag-warn' : 'hui-tag-ok') + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function fmtDate(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d') : '—';
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '单号 / 关键字',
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
                    data: [{value: '', text: '全部状态'}, {value: 'DRAFT', text: '草稿'},
                        {value: 'APPROVED', text: '已批准'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                status: S_Status.getValue() || ''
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
        // Core 只按 OrgId + keyword + status 过滤，服务端分页不支持列排序
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'documentNo', 'status', 'projectId', 'createdAt', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/purchase-requests'),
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
                text: '请购单号',
                dataIndex: 'documentNo',
                width: 170
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '项目',
                dataIndex: 'projectId',
                width: 180,
                renderer: function (value) {
                    var project = value ? Ext.Array.findBy(projectCandidates, function (item) {
                        return item.value === value;
                    }) : null;

                    return project ? Ext.String.htmlEncode(project.text) : '—';
                }
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: function (value) {
                    var date = value ? new Date(value) : null;

                    return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
                }
            }, {
                text: '操作', width: 80, menuDisabled: true,
                renderer: function (value, meta, record) {
                    return record.get('status') === 'DRAFT'
                        ? '<a class="hui-link" data-act="edit">编辑</a>' : '—';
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
            m_grid.getView().refresh();
        }

        function Reset() {
            S_Keyword.reset();
            S_Status.setValue('');
            Search();
        }

        // 统一待办只负责给业务页传定位上下文；真正的查询权限与后续采购动作仍由 ERP 接口校验。
        me.applyWorkItemContext = function (data) {
            data = data || {};
            S_Keyword.setValue(data.contextCode || '');
            S_Status.setValue('APPROVED');
            Search();
        };

        // 下拉候选只在进页面时拉一次：项目 / 物料按当前组织过滤，部门是原样平铺。
        // 三份候选各自收失败：部门端点属 admin/system 域（权限码 system.department），它 403 时不能连带把本域的项目与物料候选一起打死。
        function loadSources() {
            function failed(key) {
                return function (error) {
                    candidateError[key] = error;
                };
            }

            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/projects?enabled=true&pageIndex=1&pageSize=500'}).then(function (page) {
                    Ext.each((page && page.items) || [], function (item) {
                        projectCandidates.push({value: item.id, text: item.name + '（' + item.projectNo + '）'});
                    });
                }, failed('project')),
                Hui.util.Api.request({url: 'admin/system/departments'}).then(function (list) {
                    deptCandidates.push({value: '', text: '（不选）'});
                    Ext.each(list || [], function (item) {
                        deptCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                    });
                }, failed('dept')),
                Hui.util.Api.request({url: 'admin/erp/materials?enabled=true&pageIndex=1&pageSize=500'}).then(function (page) {
                    Ext.each((page && page.items) || [], function (item) {
                        materialMap[item.id] = item.name + '（' + item.code + '）';
                        materialCandidates.push({value: item.id, text: materialMap[item.id]});
                    });
                }, failed('material'))
            ]).then(function () {
                m_grid.getView().refresh();
            });
        }

        // 候选拉失败时把 Core 原文写进下拉空态，不让用户对着空白下拉猜是没数据还是没权限
        function candidateEmptyText(key, readyText) {
            var error = candidateError[key];

            return error ? '候选加载失败 (' + (error.title || error.status) + ')' : readyText;
        }

        // 弹窗内的控件随窗口建随窗口销毁，不做页面级复用，避免关窗后组件被 destroy
        function openEditor(record) {
            var isEdit = !!record,
                loaded = {id: null, revision: null},
                basic;

            var projectCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    emptyText: candidateEmptyText('project', '请选择项目'),
                    store: {fields: ['value', 'text'],
                        data: Ext.Array.merge([{value: '', text: '（不选）'}], projectCandidates)}
                }),
                deptCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    emptyText: candidateEmptyText('dept', '（不选）'),
                    store: {fields: ['value', 'text'], data: deptCandidates}
                }),
                materialCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    emptyText: candidateEmptyText('material', '请选择物料'),
                    store: {fields: ['value', 'text'], data: materialCandidates}
                });

            var formPanel = Ext.create('Ext.form.Panel', {
                    bodyPadding: 12,
                    defaults: {msgTarget: 'under'},
                    items: [{
                        layout: 'column',
                        border: false,
                        defaults: {labelWidth: 72, msgTarget: 'under'},
                        items: [{
                            xtype: 'combobox',
                            columnWidth: 0.5,
                            name: 'projectId',
                            fieldLabel: '项目',
                            editable: false,
                            queryMode: 'local',
                            displayField: 'text',
                            valueField: 'value',
                            store: projectCombo.getStore()
                        }, {
                            xtype: 'combobox',
                            columnWidth: 0.5,
                            name: 'departmentId',
                            fieldLabel: '部门',
                            editable: false,
                            queryMode: 'local',
                            displayField: 'text',
                            valueField: 'value',
                            store: deptCombo.getStore()
                        }]
                    }, {
                        xtype: 'textareafield',
                        name: 'reason',
                        fieldLabel: '请购原因',
                        labelWidth: 72,
                        anchor: '100%',
                        height: 60,
                        allowBlank: false,
                        blankText: '请填写请购原因',
                        maxLength: 1000
                    }]
                });

            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['id', 'materialId', 'quantity', 'requiredDate', 'remark']
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '点"加一行"添加请购明细',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '物料',
                    dataIndex: 'materialId',
                    width: 240,
                    editor: materialCombo,
                    renderer: function (value) {
                        return materialMap[value]
                            ? Ext.String.htmlEncode(materialMap[value]) : '<span class="hui-cell-sub">（未选）</span>';
                    }
                }, {
                    xtype: 'numbercolumn',
                    text: '数量',
                    dataIndex: 'quantity',
                    width: 110,
                    format: '0.0000',
                    editor: {xtype: 'numberfield', minValue: 0.0001, decimalPrecision: 4, allowBlank: false}
                }, {
                    text: '需求日期',
                    dataIndex: 'requiredDate',
                    width: 130,
                    editor: {xtype: 'datefield', format: 'Y-m-d', submitFormat: 'Y-m-d',
                        allowBlank: false, blankText: '需求日期必填'},
                    renderer: function (value) {
                        return fmtDate(value);
                    }
                }, {
                    text: '备注',
                    dataIndex: 'remark',
                    renderer: Hui.util.GridCrud.qtip,
                    flex: 1,
                    editor: {xtype: 'textfield', maxLength: 500, selectOnFocus: true}
                }]
            });

            function addLine() {
                lineStore.add(Ext.create('Ext.data.Model', {
                    id: null,
                    materialId: null,
                    quantity: 1,
                    requiredDate: new Date(),
                    remark: null
                }));
            }

            function removeLines() {
                var selected = lineGrid.getSelectionModel().getSelection();

                if (!selected.length) {
                    Ext.toast('先勾选要删除的明细行');
                    return;
                }
                lineStore.remove(selected);
            }

            function validateLines() {
                var lines = lineStore.getRange();

                if (!lines.length) {
                    return '请购明细至少一行';
                }
                for (var index = 0; index < lines.length; index++) {
                    var line = lines[index];

                    if (!line.get('materialId')) {
                        return '第 ' + (index + 1) + ' 行未选择物料';
                    }
                    if (!(line.get('quantity') > 0)) {
                        return '第 ' + (index + 1) + ' 行数量必须大于 0';
                    }
                    if (!line.get('requiredDate')) {
                        return '第 ' + (index + 1) + ' 行需求日期必填';
                    }
                }
                return null;
            }

            var win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑请购单 · ' + record.get('documentNo') : '新增请购单',
                width: 960,
                height: 560,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [{
                    xtype: 'panel',
                    border: false,
                    layout: {type: 'vbox', align: 'stretch'},
                    items: [formPanel, lineGrid],
                    dockedItems: [{
                        xtype: 'toolbar',
                        dock: 'top',
                        ui: 'transparent',
                        cls: 'hui-action-toolbar',
                        padding: '4 6',
                        items: [{
                            xtype: 'button',
                            text: '加一行',
                            iconCls: 'x-fa fa-plus',
                            ui: 'default-toolbar',
                            handler: addLine
                        }, {
                            xtype: 'button',
                            text: '删明细',
                            iconCls: 'x-fa fa-trash',
                            ui: 'default-toolbar',
                            handler: removeLines
                        }]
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
                        save(button);
                    }
                }]
            });

            basic = formPanel.getForm();

            function buildPayload() {
                var values = basic.getValues(),
                    items = [];

                Ext.each(lineStore.getRange(), function (line) {
                    items.push({
                        materialId: line.get('materialId'),
                        quantity: line.get('quantity') || 0,
                        requiredDate: line.get('requiredDate'),
                        remark: (line.get('remark') || '').trim() || null
                    });
                });

                return {
                    id: loaded.id,
                    revision: loaded.revision,
                    projectId: values.projectId || null,
                    departmentId: values.departmentId || null,
                    reason: (values.reason || '').trim(),
                    items: items
                };
            }

            function save(button) {
                var lineError;

                if (!basic.isValid()) {
                    return;
                }
                lineError = validateLines();
                if (lineError) {
                    Ext.toast(lineError);
                    return;
                }
                button.setDisabled(true).setText('保存中...');

                Hui.util.Api.request({
                    url: 'admin/erp/purchase-requests/save',
                    method: 'POST',
                    data: buildPayload()
                }).then(function () {
                    Ext.toast('保存成功');
                    win.close();
                    ReloadGrid();
                }).catch(function (error) {
                    button.setDisabled(false).setText('保存');
                    Ext.toast(error.title || '保存失败 (' + error.status + ')');
                });
            }

            if (isEdit) {
                loaded.id = record.get('id');
                loaded.revision = record.get('revision');
                win.setLoading(true);
                Hui.util.Api.request({
                    url: 'admin/erp/purchase-requests/' + record.get('id'),
                    method: 'GET'
                }).then(function (detail) {
                    basic.setValues({
                        projectId: detail.projectId || '',
                        departmentId: detail.departmentId || '',
                        reason: detail.reason
                    });
                    loaded.revision = detail.revision;
                    Ext.each(detail.items || [], function (item) {
                        lineStore.add(Ext.create('Ext.data.Model', {
                            id: item.id,
                            materialId: item.materialId,
                            quantity: item.quantity,
                            requiredDate: item.requiredDate ? new Date(item.requiredDate) : null,
                            remark: item.remark
                        }));
                    });
                    win.setLoading(false);
                }).catch(function (error) {
                    win.setLoading(false);
                    Ext.toast(error.title || '请购单加载失败 (' + error.status + ')');
                });
            } else {
                basic.setValues({projectId: '', departmentId: '', reason: ''});
            }
            win.show();
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'edit') {
                openEditor(record);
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
                text: '新增请购单',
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
            items: [S_Keyword, S_Status, searchBtn, resetBtn]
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
                padding: '4 6',
                items: [addBtn]
            }]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            loadSources();
        });
    }
});