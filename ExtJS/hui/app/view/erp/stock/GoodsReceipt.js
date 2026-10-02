/**
 * 采购收货：查询条 + 主表（服务端分页）+ 只读详情弹窗 + 新增收货弹窗 + 确认动作。
 * 字段与 Core 的 ErpStockDocumentDto / ErpStockLineDto / CreateErpGoodsReceiptInput / PostErpStockDocumentInput 对齐。
 * 收货来源取自 OPEN 采购订单行（orderItemId），逐行填到货/合格/拒收，Core 要求"合格+拒收==到货、到货>0、最多四位小数、来源不重复"。
 * 收货只有 create + confirm（无编辑/删除）：DRAFT 行给"确认"(高风险 erp.stock.goods-receipt.confirm)，CONFIRMED 行只读。
 * 确认走 CommandId + ExpectedRevision 乐观并发。
 */
Ext.define('Hui.view.erp.stock.GoodsReceipt', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-stock-goods-receipt',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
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
            warehouseMap = {},
            warehouseCandidates = [],
            materialMap = {},
            poMap = {},
            deliverablePos = [];

        var STATUS_TEXT = {
            DRAFT: '草稿',
            CONFIRMED: '已确认'
        };

        function renderStatus(value) {
            return '<span class="hui-tag ' + (value === 'CONFIRMED' ? 'hui-tag-ok' : 'hui-tag-warn') + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function warehouseText(value) {
            return warehouseMap[value] ? Ext.String.htmlEncode(warehouseMap[value]) : '—';
        }

        function poText(value) {
            return poMap[value] ? Ext.String.htmlEncode(poMap[value]) : '—';
        }

        function materialText(value) {
            return materialMap[value]
                ? Ext.String.htmlEncode(materialMap[value]) : '<span class="hui-cell-sub">（未知物料）</span>';
        }

        function money(value) {
            return Ext.util.Format.number(Number(value), '0,000.00');
        }

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        //#region 查询控件
        // goods-receipts 列表按 OrgId + warehouseId + status 过滤（ErpStockQuery），无 keyword
        var S_Warehouse = Ext.create('Ext.form.field.ComboBox', {
                width: 180,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部仓库'}]},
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
                    data: [{value: '', text: '全部状态'}, {value: 'DRAFT', text: '草稿'},
                        {value: 'CONFIRMED', text: '已确认'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                warehouseId: S_Warehouse.getValue() || '',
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
            fields: ['id', 'documentNo', 'sourceId', 'warehouseId', 'status', 'createdAt', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/goods-receipts'),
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
                text: '收货单号',
                dataIndex: 'documentNo',
                width: 170
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '来源采购订单',
                dataIndex: 'sourceId',
                width: 170,
                renderer: poText
            }, {
                text: '仓库',
                dataIndex: 'warehouseId',
                width: 160,
                renderer: warehouseText
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: fmtDateTime
            }, {
                text: '版本',
                dataIndex: 'revision',
                width: 60,
                align: 'center'
            }, {
                text: '操作', width: 110, menuDisabled: true,
                renderer: function (value, meta, record) {
                    return record.get('status') === 'DRAFT'
                        ? '<a class="hui-link" data-act="confirm">确认</a><span class="hui-col-sep">|</span>' +
                            '<a class="hui-link" data-act="detail">详情</a>'
                        : '<a class="hui-link" data-act="detail">详情</a>';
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
            S_Warehouse.setValue('');
            S_Status.setValue('');
            Search();
        }

        // 候选一次拉齐：仓库/物料用于回显与详情，采购订单用于来源单号回显与新增选单（只列 OPEN）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/warehouses?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/materials?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/purchase-orders?pageIndex=1&pageSize=500'})
            ]).then(function (results) {
                var warehouses = (results[0] && results[0].items) || [],
                    materials = (results[1] && results[1].items) || [],
                    orders = (results[2] && results[2].items) || [];

                warehouseMap = {};
                warehouseCandidates = [{value: '', text: '全部仓库'}];
                Ext.each(warehouses, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    warehouseMap[item.id] = text;
                    warehouseCandidates.push({value: item.id, text: text});
                });
                S_Warehouse.getStore().loadData(warehouseCandidates);

                materialMap = {};
                Ext.each(materials, function (item) {
                    materialMap[item.id] = item.name + '（' + item.code + '）';
                });

                poMap = {};
                deliverablePos = [];
                Ext.each(orders, function (item) {
                    poMap[item.id] = item.documentNo;
                    if (item.status === 'OPEN') {
                        deliverablePos.push({value: item.id, text: item.documentNo});
                    }
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与新增选单，主表照常浏览
            });
        }

        function openDetail(record) {
            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['lineNo', 'sourceItemId', 'materialId', 'arrivedQty', 'acceptedQty', 'rejectedQty', 'stockedQty', 'unitCost']
            });

            var head = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                border: false,
                defaults: {xtype: 'displayfield', width: 280},
                items: [
                    {name: 'documentNo', fieldLabel: '收货单号'},
                    {name: 'sourcePo', fieldLabel: '来源采购订单'},
                    {name: 'warehouse', fieldLabel: '仓库'},
                    {name: 'status', fieldLabel: '状态'},
                    {name: 'createdAt', fieldLabel: '创建时间'},
                    {name: 'revision', fieldLabel: '版本'}
                ]
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                viewConfig: {
                    emptyText: '该收货单没有明细行',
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
                    width: 240,
                    renderer: materialText
                }, {
                    xtype: 'numbercolumn',
                    text: '到货',
                    dataIndex: 'arrivedQty',
                    width: 100,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '合格',
                    dataIndex: 'acceptedQty',
                    width: 100,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '拒收',
                    dataIndex: 'rejectedQty',
                    width: 100,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '已入库',
                    dataIndex: 'stockedQty',
                    width: 100,
                    format: '0.0000'
                }, {
                    text: '单位成本',
                    dataIndex: 'unitCost',
                    width: 110,
                    align: 'right',
                    renderer: money
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '收货单详情 · ' + record.get('documentNo'),
                width: 900,
                height: 500,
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
            Hui.util.Api.request({url: 'admin/erp/goods-receipts/' + record.get('id'), method: 'GET'}).then(function (detail) {
                head.getForm().setValues({
                    documentNo: detail.documentNo,
                    sourcePo: poMap[detail.sourceId] || '—',
                    warehouse: warehouseMap[detail.warehouseId] || '—',
                    status: STATUS_TEXT[detail.status] || detail.status || '—',
                    createdAt: fmtDateTime(detail.createdAt),
                    revision: String(detail.revision)
                });
                Ext.each(detail.items || [], function (item) {
                    lineStore.add(Ext.create('Ext.data.Model', {
                        lineNo: item.lineNo, sourceItemId: item.sourceItemId, materialId: item.materialId,
                        arrivedQty: item.arrivedQty, acceptedQty: item.acceptedQty, rejectedQty: item.rejectedQty,
                        stockedQty: item.stockedQty, unitCost: item.unitCost
                    }));
                });
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '收货单加载失败 (' + error.status + ')');
            });

            win.show();
        }

        function confirmReceipt(record) {
            Ext.Msg.confirm('收货确认',
                '确定确认收货单「' + Ext.String.htmlEncode(record.get('documentNo')) + '」？确认后合格量计入采购订单且不可撤销。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/erp/goods-receipts/' + record.get('id') + '/confirm',
                        method: 'POST',
                        data: {commandId: newGuid(), expectedRevision: record.get('revision')}
                    }).then(function () {
                        Ext.toast('已确认');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '确认失败 (' + error.status + ')');
                    });
                });
        }

        // 新增收货：选 OPEN 采购订单→载入其行→逐行填到货/合格/拒收（合格+拒收须等于到货）
        function openEditor() {
            var poCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: deliverablePos},
                    emptyText: '请选择采购订单',
                    listeners: {
                        select: function (combo, selected) {
                            loadPoLines(selected[0].get('value'));
                        }
                    }
                }),
                warehouseCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'],
                        data: Ext.Array.filter(warehouseCandidates, function (item) {
                            return item.value !== '';
                        })},
                    emptyText: '请选择收货仓库'
                });

            var formPanel = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                defaults: {msgTarget: 'under'},
                items: [{
                    layout: 'column',
                    border: false,
                    defaults: {labelWidth: 90, msgTarget: 'under'},
                    items: [{
                        xtype: 'combobox',
                        columnWidth: 0.4,
                        name: 'purchaseOrderId',
                        fieldLabel: '采购订单',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择采购订单',
                        store: poCombo.getStore()
                    }, {
                        xtype: 'combobox',
                        columnWidth: 0.35,
                        name: 'warehouseId',
                        fieldLabel: '收货仓库',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择收货仓库',
                        store: warehouseCombo.getStore()
                    }, {
                        xtype: 'datefield',
                        columnWidth: 0.25,
                        name: 'receiptDate',
                        fieldLabel: '收货日期',
                        format: 'Y-m-d',
                        submitFormat: 'Y-m-d',
                        allowBlank: false,
                        blankText: '必填'
                    }]
                }]
            });

            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['orderItemId', 'materialId', 'orderedQty', 'arrivedQty', 'acceptedQty', 'rejectedQty']
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    emptyText: '先选择采购订单，其行将载入此处（不填到货量的行不生成收货）',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '物料',
                    dataIndex: 'materialId',
                    width: 240,
                    renderer: materialText
                }, {
                    xtype: 'numbercolumn',
                    text: '订购量',
                    dataIndex: 'orderedQty',
                    width: 100,
                    format: '0.0000'
                }, {
                    text: '到货',
                    dataIndex: 'arrivedQty',
                    width: 100,
                    editor: {xtype: 'numberfield', minValue: 0, decimalPrecision: 4, allowBlank: true}
                }, {
                    text: '合格',
                    dataIndex: 'acceptedQty',
                    width: 100,
                    editor: {xtype: 'numberfield', minValue: 0, decimalPrecision: 4, allowBlank: true}
                }, {
                    text: '拒收',
                    dataIndex: 'rejectedQty',
                    width: 100,
                    editor: {xtype: 'numberfield', minValue: 0, decimalPrecision: 4, allowBlank: true}
                }]
            });

            function loadPoLines(poId) {
                lineStore.removeAll();
                if (!poId) {
                    return;
                }
                lineGrid.setLoading(true);
                Hui.util.Api.request({url: 'admin/erp/purchase-orders/' + poId, method: 'GET'}).then(function (detail) {
                    Ext.each(detail.items || [], function (item) {
                        lineStore.add(Ext.create('Ext.data.Model', {
                            orderItemId: item.id, materialId: item.materialId, orderedQty: item.orderedQty,
                            arrivedQty: 0, acceptedQty: 0, rejectedQty: 0
                        }));
                    });
                    lineGrid.setLoading(false);
                }).catch(function (error) {
                    lineGrid.setLoading(false);
                    Ext.toast(error.title || '采购订单明细加载失败 (' + error.status + ')');
                });
            }

            function validateLines() {
                var lines = lineStore.getRange(),
                    received = 0;

                if (!lines.length) {
                    return '请先选择采购订单以载入来源行';
                }
                for (var index = 0; index < lines.length; index++) {
                    var line = lines[index],
                        arrived = Number(line.get('arrivedQty')) || 0,
                        accepted = Number(line.get('acceptedQty')) || 0,
                        rejected = Number(line.get('rejectedQty')) || 0;

                    if (arrived === 0 && accepted === 0 && rejected === 0) {
                        continue;
                    }
                    received += 1;
                    if (!(arrived > 0)) {
                        return '第 ' + (index + 1) + ' 行到货量必须大于 0';
                    }
                    if (accepted < 0 || rejected < 0 || accepted + rejected !== arrived) {
                        return '第 ' + (index + 1) + ' 行合格与拒收之和必须等于到货量';
                    }
                }
                if (!received) {
                    return '请至少填写一行到货量';
                }
                return null;
            }

            var win = Ext.create('Ext.window.Window', {
                title: '新增收货单',
                width: 900,
                height: 560,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [{
                    xtype: 'panel',
                    border: false,
                    layout: {type: 'vbox', align: 'stretch'},
                    items: [formPanel, lineGrid]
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
                    var arrived = Number(line.get('arrivedQty')) || 0;

                    if (arrived > 0) {
                        items.push({
                            orderItemId: line.get('orderItemId'),
                            arrivedQty: arrived,
                            acceptedQty: Number(line.get('acceptedQty')) || 0,
                            rejectedQty: Number(line.get('rejectedQty')) || 0
                        });
                    }
                });

                return {
                    purchaseOrderId: values.purchaseOrderId,
                    warehouseId: values.warehouseId,
                    receiptDate: values.receiptDate,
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
                    url: 'admin/erp/goods-receipts/save',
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

            basic.setValues({purchaseOrderId: '', warehouseId: '', receiptDate: new Date()});
            win.show();
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'detail') {
                openDetail(record);
            } else if (target.getAttribute('data-act') === 'confirm') {
                confirmReceipt(record);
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
                text: '新增收货单',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: openEditor
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Warehouse, S_Status, searchBtn, resetBtn]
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
