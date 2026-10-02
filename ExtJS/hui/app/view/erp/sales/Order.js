/**
 * 销售订单：查询条 + 主表（服务端分页）+ 只读详情弹窗 + 新增弹窗（单据头 + 明细行内编辑）。
 * 字段与 Core 的 ErpSalesOrderDto / ErpSalesOrderLineDto / CreateErpSalesOrderInput 对齐。
 * Core 的销售订单只有创建端点（sales-orders/save 强制新单为 OPEN），没有编辑与删除，
 * 所以操作列只给"详情"，新增编辑器不回传 id/revision。
 * 计量单位不开放手填：Core 校验"仅支持物料基础计量单位"，选物料后自动带出该物料的 BaseUomId。
 */
Ext.define('Hui.view.erp.sales.Order', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-sales-order',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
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
            customerMap = {},
            customerCandidates = [],
            projectCandidates = [],
            materialMap = {},
            materialCandidates = [],
            uomMap = {};

        var STATUS_TEXT = {
            OPEN: '进行中',
            DELIVERING: '发货中',
            COMPLETED: '已完成'
        };

        function renderStatus(value) {
            var tag = value === 'COMPLETED' ? 'hui-tag-ok'
                : value === 'DELIVERING' ? 'hui-tag-warn' : 'hui-tag';

            return '<span class="hui-tag ' + tag + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function fmtDate(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d') : '—';
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function customerText(value) {
            return customerMap[value] ? Ext.String.htmlEncode(customerMap[value]) : '—';
        }

        function materialText(value) {
            return materialMap[value]
                ? Ext.String.htmlEncode(materialMap[value].text) : '<span class="hui-cell-sub">（未选）</span>';
        }

        function uomText(value) {
            return uomMap[value] ? Ext.String.htmlEncode(uomMap[value]) : '—';
        }

        //#region 查询控件
        // Core 的 ErpSalesQuery 只按 OrgId + customerId + status 过滤，销售订单列表不吃 warehouseId，也没有 keyword
        var S_Customer = Ext.create('Ext.form.field.ComboBox', {
                width: 200,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部客户'}]},
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'OPEN', text: '进行中'},
                        {value: 'DELIVERING', text: '发货中'}, {value: 'COMPLETED', text: '已完成'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                customerId: S_Customer.getValue() || '',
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
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 20,
            fields: ['id', 'orderNo', 'customerId', 'projectId', 'orderDate', 'status', 'createdAt', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/sales-orders'),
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
                    showLoadError(Hui.util.Api.buildError(operation.getResponse()));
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
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '销售单号',
                dataIndex: 'orderNo',
                width: 170
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '客户',
                dataIndex: 'customerId',
                width: 200,
                renderer: customerText
            }, {
                text: '订单日期',
                dataIndex: 'orderDate',
                width: 110,
                renderer: fmtDate
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: fmtDateTime
            }, {
                text: '版本',
                dataIndex: 'revision',
                width: 70,
                align: 'center'
            }, {
                text: '操作', width: 70, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="detail">详情</a>';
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
            S_Customer.setValue('');
            S_Status.setValue('');
            Search();
        }

        // 下拉候选只在进页面时拉一次：客户/项目/物料按当前组织过滤，计量单位全量取来做名称回显与基础单位带出
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/customers?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/projects?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/materials?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/uoms'})
            ]).then(function (results) {
                var customers = (results[0] && results[0].items) || [],
                    projects = (results[1] && results[1].items) || [],
                    materials = (results[2] && results[2].items) || [],
                    uoms = results[3] || [];

                customerMap = {};
                customerCandidates = [{value: '', text: '全部客户'}];
                Ext.each(customers, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    customerMap[item.id] = text;
                    customerCandidates.push({value: item.id, text: text});
                });
                S_Customer.getStore().loadData(customerCandidates);

                projectCandidates = [{value: '', text: '（不选）'}];
                Ext.each(projects, function (item) {
                    projectCandidates.push({value: item.id, text: item.name + '（' + item.projectNo + '）'});
                });

                materialMap = {};
                materialCandidates = [];
                Ext.each(materials, function (item) {
                    materialMap[item.id] = {text: item.name + '（' + item.code + '）', baseUomId: item.baseUomId};
                    materialCandidates.push({value: item.id, text: materialMap[item.id].text});
                });

                uomMap = {};
                Ext.each(uoms, function (item) {
                    uomMap[item.id] = item.name + '（' + item.code + '）';
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响客户/物料名回显与新增下拉，主表照常浏览
            });
        }

        // 只读详情：Core 没有编辑端点，详情窗只展示单据头与明细行
        function openDetail(record) {
            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['lineNo', 'materialId', 'uomId', 'quantity', 'deliveredQty', 'unitPrice']
            });

            var head = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                border: false,
                defaults: {xtype: 'displayfield', width: 260},
                items: [
                    {name: 'orderNo', fieldLabel: '销售单号'},
                    {name: 'customer', fieldLabel: '客户'},
                    {name: 'project', fieldLabel: '项目'},
                    {name: 'orderDate', fieldLabel: '订单日期'},
                    {name: 'status', fieldLabel: '状态'},
                    {name: 'revision', fieldLabel: '版本'}
                ]
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                viewConfig: {
                    emptyText: '该销售订单没有明细行',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '行号',
                    dataIndex: 'lineNo',
                    width: 60,
                    align: 'center'
                }, {
                    text: '物料',
                    dataIndex: 'materialId',
                    width: 220,
                    renderer: materialText
                }, {
                    text: '计量单位',
                    dataIndex: 'uomId',
                    width: 130,
                    renderer: uomText
                }, {
                    xtype: 'numbercolumn',
                    text: '数量',
                    dataIndex: 'quantity',
                    width: 100,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '已发货',
                    dataIndex: 'deliveredQty',
                    width: 100,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '单价',
                    dataIndex: 'unitPrice',
                    width: 110,
                    format: '0.0000'
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '销售订单详情 · ' + record.get('orderNo'),
                width: 900,
                height: 520,
                modal: true,
                constrain: true,
                layout: {type: 'vbox', align: 'stretch'},
                items: [head, lineGrid],
                buttons: [{
                    text: '关闭',
                    handler: function () {
                        win.close();
                    }
                }]
            });

            win.setLoading(true);
            Hui.util.Api.request({
                url: 'admin/erp/sales-orders/' + record.get('id'),
                method: 'GET'
            }).then(function (detail) {
                var project = detail.projectId
                    ? Ext.Array.findBy(projectCandidates, function (item) {
                        return item.value === detail.projectId;
                    }) : null;

                head.getForm().setValues({
                    orderNo: detail.orderNo,
                    customer: customerMap[detail.customerId] || '—',
                    project: project ? project.text : '—',
                    orderDate: fmtDate(detail.orderDate),
                    status: STATUS_TEXT[detail.status] || detail.status || '—',
                    revision: String(detail.revision)
                });
                Ext.each(detail.items || [], function (item) {
                    lineStore.add(Ext.create('Ext.data.Model', {
                        lineNo: item.lineNo, materialId: item.materialId, uomId: item.uomId,
                        quantity: item.quantity, deliveredQty: item.deliveredQty, unitPrice: item.unitPrice
                    }));
                });
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '销售订单加载失败 (' + error.status + ')');
            });

            win.show();
        }

        // 新增编辑器：弹窗内控件随窗口建随窗口销毁，避免关窗后组件被 destroy
        function openEditor() {
            var customerCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: Ext.Array.filter(customerCandidates, function (item) {
                        return item.value !== '';
                    })}
                }),
                projectCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: projectCandidates}
                }),
                materialCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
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
                        name: 'customerId',
                        fieldLabel: '客户',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择客户',
                        store: customerCombo.getStore()
                    }, {
                        xtype: 'combobox',
                        columnWidth: 0.5,
                        name: 'projectId',
                        fieldLabel: '项目',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        store: projectCombo.getStore()
                    }]
                }, {
                    xtype: 'datefield',
                    name: 'orderDate',
                    fieldLabel: '订单日期',
                    labelWidth: 72,
                    width: 260,
                    format: 'Y-m-d',
                    submitFormat: 'Y-m-d',
                    allowBlank: false,
                    blankText: '订单日期必填'
                }]
            });

            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['materialId', 'uomId', 'quantity', 'unitPrice']
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    emptyText: '点"加一行"添加销售明细',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '物料',
                    dataIndex: 'materialId',
                    width: 240,
                    editor: materialCombo,
                    renderer: materialText
                }, {
                    text: '计量单位',
                    dataIndex: 'uomId',
                    width: 130,
                    renderer: uomText
                }, {
                    xtype: 'numbercolumn',
                    text: '数量',
                    dataIndex: 'quantity',
                    width: 110,
                    format: '0.0000',
                    editor: {xtype: 'numberfield', minValue: 0.0001, decimalPrecision: 4, allowBlank: false}
                }, {
                    xtype: 'numbercolumn',
                    text: '单价',
                    dataIndex: 'unitPrice',
                    width: 120,
                    format: '0.0000',
                    editor: {xtype: 'numberfield', minValue: 0, decimalPrecision: 4, allowBlank: false}
                }]
            });

            function addLine() {
                lineStore.add(Ext.create('Ext.data.Model', {
                    materialId: null,
                    uomId: null,
                    quantity: 1,
                    unitPrice: 0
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

            // 换物料时把计量单位锁定为该物料的基础单位（Core 只接受基础计量单位，不给手填）
            lineGrid.on('edit', function (editor, context) {
                if (context.field !== 'materialId') {
                    return;
                }
                var material = materialMap[context.value];

                context.record.set('uomId', material ? material.baseUomId : null);
                lineGrid.getView().refresh();
            });

            function isFourDecimals(value) {
                var n = Number(value);

                return !isNaN(n) && Math.abs(n - Number(n.toFixed(4))) < 1e-9;
            }

            function validateLines() {
                var lines = lineStore.getRange();

                if (!lines.length) {
                    return '销售明细至少一行';
                }
                for (var index = 0; index < lines.length; index++) {
                    var line = lines[index],
                        quantity = Number(line.get('quantity')),
                        unitPrice = Number(line.get('unitPrice'));

                    if (!line.get('materialId')) {
                        return '第 ' + (index + 1) + ' 行未选择物料';
                    }
                    if (!line.get('uomId')) {
                        return '第 ' + (index + 1) + ' 行未取到基础计量单位';
                    }
                    if (!(quantity > 0) || !isFourDecimals(quantity)) {
                        return '第 ' + (index + 1) + ' 行数量必须大于 0 且最多四位小数';
                    }
                    if (!(unitPrice >= 0) || !isFourDecimals(unitPrice)) {
                        return '第 ' + (index + 1) + ' 行单价不能为负且最多四位小数';
                    }
                }
                return null;
            }

            var win = Ext.create('Ext.window.Window', {
                title: '新增销售订单',
                width: 900,
                height: 540,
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

            var basic = formPanel.getForm();

            function buildPayload() {
                var values = basic.getValues(),
                    items = [];

                Ext.each(lineStore.getRange(), function (line) {
                    items.push({
                        materialId: line.get('materialId'),
                        uomId: line.get('uomId'),
                        quantity: line.get('quantity') || 0,
                        unitPrice: line.get('unitPrice') || 0
                    });
                });

                return {
                    customerId: values.customerId,
                    projectId: values.projectId || null,
                    orderDate: values.orderDate,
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
                    url: 'admin/erp/sales-orders/save',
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

            basic.setValues({customerId: '', projectId: '', orderDate: new Date()});
            win.show();
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'detail') {
                openDetail(record);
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
                text: '新增销售订单',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: openEditor
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Customer, S_Status, searchBtn, resetBtn]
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
