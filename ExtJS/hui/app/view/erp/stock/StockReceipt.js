/**
 * 采购入库：查询条 + 主表（服务端分页）+ 只读详情弹窗 + 新增入库弹窗 + 过账动作。
 * 字段与 Core 的 ErpStockDocumentDto / ErpStockLineDto / CreateErpStockReceiptInput / PostErpStockDocumentInput 对齐。
 * 入库来源取自 CONFIRMED 收货单行（sourceItemId=收货明细 id），逐行填本次入库数量，Core 在过账时校验"累计入库≤收货合格量"。
 * 入库只有 create + post（无编辑/删除）；仓库随来源收货单继承，故新增窗不选仓库、也不填日期。
 * DRAFT 行给"过账"(高风险 erp.stock.receipt.post)，POSTED 行只读；过账走 CommandId + ExpectedRevision 乐观并发。
 */
Ext.define('Hui.view.erp.stock.StockReceipt', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-stock-receipt',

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
            grMap = {},
            confirmableGoodsReceipts = [];

        var STATUS_TEXT = {
            DRAFT: '草稿',
            POSTED: '已过账'
        };

        function renderStatus(value) {
            return '<span class="hui-tag ' + (value === 'POSTED' ? 'hui-tag-ok' : 'hui-tag-warn') + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function warehouseText(value) {
            return warehouseMap[value] ? Ext.String.htmlEncode(warehouseMap[value]) : '—';
        }

        function grText(value) {
            return grMap[value] ? Ext.String.htmlEncode(grMap[value]) : '—';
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
        // stock-receipts 列表按 OrgId + warehouseId + status 过滤（ErpStockQuery），无 keyword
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
                        {value: 'POSTED', text: '已过账'}]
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
                url: Hui.util.Api.absUrl('admin/erp/stock-receipts'),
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
                text: '入库单号',
                dataIndex: 'documentNo',
                width: 170
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '来源收货单',
                dataIndex: 'sourceId',
                width: 170,
                renderer: grText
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
                        ? '<a class="hui-link" data-act="post">过账</a><span class="hui-col-sep">|</span>' +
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

        // 候选一次拉齐：仓库/物料用于回显与详情；收货单用于来源单号回显与新增选单（只列 CONFIRMED）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/warehouses?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/materials?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/goods-receipts?pageIndex=1&pageSize=500'})
            ]).then(function (results) {
                var warehouses = (results[0] && results[0].items) || [],
                    materials = (results[1] && results[1].items) || [],
                    receipts = (results[2] && results[2].items) || [];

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

                grMap = {};
                confirmableGoodsReceipts = [];
                Ext.each(receipts, function (item) {
                    grMap[item.id] = item.documentNo;
                    if (item.status === 'CONFIRMED') {
                        confirmableGoodsReceipts.push({value: item.id, text: item.documentNo});
                    }
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与新增选单，主表照常浏览
            });
        }

        function openDetail(record) {
            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['lineNo', 'sourceItemId', 'materialId', 'quantity', 'unitCost', 'amount']
            });

            var head = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                border: false,
                defaults: {xtype: 'displayfield', width: 280},
                items: [
                    {name: 'documentNo', fieldLabel: '入库单号'},
                    {name: 'sourceGr', fieldLabel: '来源收货单'},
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
                    emptyText: '该入库单没有明细行',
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
                    width: 260,
                    renderer: materialText
                }, {
                    xtype: 'numbercolumn',
                    text: '入库数量',
                    dataIndex: 'quantity',
                    width: 120,
                    format: '0.0000'
                }, {
                    text: '单位成本',
                    dataIndex: 'unitCost',
                    width: 120,
                    align: 'right',
                    renderer: money
                }, {
                    text: '金额',
                    dataIndex: 'amount',
                    width: 130,
                    align: 'right',
                    renderer: money
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '入库单详情 · ' + record.get('documentNo'),
                width: 860,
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
            Hui.util.Api.request({url: 'admin/erp/stock-receipts/' + record.get('id'), method: 'GET'}).then(function (detail) {
                head.getForm().setValues({
                    documentNo: detail.documentNo,
                    sourceGr: grMap[detail.sourceId] || '—',
                    warehouse: warehouseMap[detail.warehouseId] || '—',
                    status: STATUS_TEXT[detail.status] || detail.status || '—',
                    createdAt: fmtDateTime(detail.createdAt),
                    revision: String(detail.revision)
                });
                Ext.each(detail.items || [], function (item) {
                    lineStore.add(Ext.create('Ext.data.Model', {
                        lineNo: item.lineNo, sourceItemId: item.sourceItemId, materialId: item.materialId,
                        quantity: item.quantity, unitCost: item.unitCost, amount: item.amount
                    }));
                });
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '入库单加载失败 (' + error.status + ')');
            });

            win.show();
        }

        function postReceipt(record) {
            Ext.Msg.confirm('入库过账',
                '确定对入库单「' + Ext.String.htmlEncode(record.get('documentNo')) + '」过账？过账后计入库存余额且不可撤销。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/erp/stock-receipts/' + record.get('id') + '/post',
                        method: 'POST',
                        data: {commandId: newGuid(), expectedRevision: record.get('revision')}
                    }).then(function () {
                        Ext.toast('已过账');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '过账失败 (' + error.status + ')');
                    });
                });
        }

        // 新增入库：选 CONFIRMED 收货单→载入其行→逐行填本次入库数量（不超过剩余可入库=合格-已入库）
        function openEditor() {
            var formPanel = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                defaults: {msgTarget: 'under'},
                items: [{
                    xtype: 'combobox',
                    name: 'goodsReceiptId',
                    fieldLabel: '来源收货单',
                    labelWidth: 90,
                    width: 420,
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择已确认收货单',
                    emptyText: '请选择已确认收货单',
                    store: {fields: ['value', 'text'], data: confirmableGoodsReceipts},
                    listeners: {
                        select: function (combo, selected) {
                            loadGrLines(selected[0].get('value'));
                        }
                    }
                }]
            });

            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['sourceItemId', 'materialId', 'acceptedQty', 'stockedQty', 'quantity']
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    emptyText: '先选择收货单，其合格行将载入此处（不填入库量的行不生成入库）',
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
                    text: '合格量',
                    dataIndex: 'acceptedQty',
                    width: 110,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '已入库',
                    dataIndex: 'stockedQty',
                    width: 110,
                    format: '0.0000'
                }, {
                    text: '本次入库数量',
                    dataIndex: 'quantity',
                    width: 140,
                    editor: {xtype: 'numberfield', minValue: 0, decimalPrecision: 4, allowBlank: true},
                    renderer: function (value, meta, record) {
                        var remaining = Number(record.get('acceptedQty')) - Number(record.get('stockedQty'));

                        return (value || value === 0)
                            ? Ext.util.Format.number(value, '0.0000')
                            : '<span class="hui-cell-sub">≤ ' + Ext.util.Format.number(remaining, '0.0000') + '</span>';
                    }
                }]
            });

            function loadGrLines(grId) {
                lineStore.removeAll();
                if (!grId) {
                    return;
                }
                lineGrid.setLoading(true);
                Hui.util.Api.request({url: 'admin/erp/goods-receipts/' + grId, method: 'GET'}).then(function (detail) {
                    Ext.each(detail.items || [], function (item) {
                        lineStore.add(Ext.create('Ext.data.Model', {
                            sourceItemId: item.id, materialId: item.materialId,
                            acceptedQty: item.acceptedQty, stockedQty: item.stockedQty || 0, quantity: null
                        }));
                    });
                    lineGrid.setLoading(false);
                }).catch(function (error) {
                    lineGrid.setLoading(false);
                    Ext.toast(error.title || '收货单明细加载失败 (' + error.status + ')');
                });
            }

            function validateLines() {
                var lines = lineStore.getRange(),
                    picked = 0;

                if (!lines.length) {
                    return '请先选择收货单以载入来源行';
                }
                for (var index = 0; index < lines.length; index++) {
                    var line = lines[index],
                        remaining = Number(line.get('acceptedQty')) - Number(line.get('stockedQty')),
                        quantity = line.get('quantity');

                    if (quantity === null || quantity === '' || quantity === 0) {
                        continue;
                    }
                    picked += 1;
                    if (!(quantity > 0)) {
                        return '第 ' + (index + 1) + ' 行入库数量必须大于 0';
                    }
                    if (quantity > remaining) {
                        return '第 ' + (index + 1) + ' 行入库数量超过剩余可入库 ' + Ext.util.Format.number(remaining, '0.0000');
                    }
                }
                if (!picked) {
                    return '请至少填写一行本次入库数量';
                }
                return null;
            }

            var win = Ext.create('Ext.window.Window', {
                title: '新增入库单',
                width: 820,
                height: 520,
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
                    var quantity = line.get('quantity');

                    if (quantity !== null && quantity !== '' && quantity > 0) {
                        items.push({sourceItemId: line.get('sourceItemId'), quantity: quantity});
                    }
                });

                return {
                    goodsReceiptId: values.goodsReceiptId,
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
                    url: 'admin/erp/stock-receipts/save',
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

            basic.setValues({goodsReceiptId: ''});
            win.show();
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'detail') {
                openDetail(record);
            } else if (target.getAttribute('data-act') === 'post') {
                postReceipt(record);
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
                text: '新增入库单',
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
