/**
 * 销售发货：查询条 + 主表（服务端分页）+ 只读详情弹窗 + 新增发货弹窗 + 过账动作。
 * 字段与 Core 的 ErpDeliveryDto / ErpDeliveryLineDto / CreateErpDeliveryInput / PostErpDeliveryInput 对齐。
 * 发货来源取自销售订单行（salesOrderItemId），选订单后拉其明细行填"本次发货数量"，
 * Core 校验发货量不得超过订单剩余（订单数量 - 已发货）。
 * 发货只有创建端点（无编辑/删除）；DRAFT 行给"过账"（高风险动作 erp.sales.delivery.post），POSTED 行只读。
 * 过账走 CommandId + ExpectedRevision 乐观并发。
 */
Ext.define('Hui.view.erp.sales.Delivery', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-sales-delivery',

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
            orderMap = {},
            deliverableOrders = [],
            warehouseMap = {},
            warehouseCandidates = [],
            materialMap = {};

        var STATUS_TEXT = {
            DRAFT: '草稿',
            POSTED: '已过账'
        };

        function renderStatus(value) {
            return '<span class="hui-tag ' + (value === 'POSTED' ? 'hui-tag-ok' : 'hui-tag-warn') + '">' +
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

        function orderText(value) {
            return orderMap[value] ? Ext.String.htmlEncode(orderMap[value]) : '—';
        }

        function warehouseText(value) {
            return warehouseMap[value] ? Ext.String.htmlEncode(warehouseMap[value]) : '—';
        }

        function materialText(value) {
            return materialMap[value]
                ? Ext.String.htmlEncode(materialMap[value]) : '<span class="hui-cell-sub">（未知物料）</span>';
        }

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        //#region 查询控件
        // Core 的发货列表按 OrgId + warehouseId + status 过滤（ErpSalesQuery 复用，销售侧 warehouseId 只对发货生效），无 keyword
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
            fields: ['id', 'deliveryNo', 'salesOrderId', 'warehouseId', 'status', 'createdAt', 'postedAt', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/deliveries'),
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
                text: '发货单号',
                dataIndex: 'deliveryNo',
                width: 170
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '销售订单',
                dataIndex: 'salesOrderId',
                width: 170,
                renderer: orderText
            }, {
                text: '仓库',
                dataIndex: 'warehouseId',
                width: 150,
                renderer: warehouseText
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: fmtDateTime
            }, {
                text: '过账时间',
                dataIndex: 'postedAt',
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
                        ? '<a class="hui-link" data-act="post">过账</a><span class="hui-col-sep">|</span><a class="hui-link" data-act="detail">详情</a>'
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

        // 下拉与回显源：仓库/物料/销售订单各拉一次；deliverableOrders 只留 OPEN/DELIVERING 供新增选单
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/warehouses?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/materials?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/sales-orders?pageIndex=1&pageSize=500'})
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

                orderMap = {};
                deliverableOrders = [];
                Ext.each(orders, function (item) {
                    orderMap[item.id] = item.orderNo;
                    if (item.status === 'OPEN' || item.status === 'DELIVERING') {
                        deliverableOrders.push({value: item.id, text: item.orderNo + '（' +
                            (item.status === 'OPEN' ? '进行中' : '发货中') + '）'});
                    }
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与新增选单，主表照常浏览
            });
        }

        // 只读详情：Core 没有编辑端点，详情窗只展示单头与发货行
        function openDetail(record) {
            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['lineNo', 'salesOrderItemId', 'materialId', 'quantity']
            });

            var head = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                border: false,
                defaults: {xtype: 'displayfield', width: 280},
                items: [
                    {name: 'deliveryNo', fieldLabel: '发货单号'},
                    {name: 'order', fieldLabel: '销售订单'},
                    {name: 'warehouse', fieldLabel: '仓库'},
                    {name: 'status', fieldLabel: '状态'},
                    {name: 'createdAt', fieldLabel: '创建时间'},
                    {name: 'postedAt', fieldLabel: '过账时间'},
                    {name: 'revision', fieldLabel: '版本'}
                ]
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                viewConfig: {
                    emptyText: '该发货单没有明细行',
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
                    text: '发货数量',
                    dataIndex: 'quantity',
                    width: 120,
                    format: '0.0000'
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '销售发货详情 · ' + record.get('deliveryNo'),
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
            Hui.util.Api.request({url: 'admin/erp/deliveries/' + record.get('id'), method: 'GET'}).then(function (detail) {
                head.getForm().setValues({
                    deliveryNo: detail.deliveryNo,
                    order: orderMap[detail.salesOrderId] || '—',
                    warehouse: warehouseMap[detail.warehouseId] || '—',
                    status: STATUS_TEXT[detail.status] || detail.status || '—',
                    createdAt: fmtDateTime(detail.createdAt),
                    postedAt: fmtDateTime(detail.postedAt),
                    revision: String(detail.revision)
                });
                Ext.each(detail.items || [], function (item) {
                    lineStore.add(Ext.create('Ext.data.Model', {
                        lineNo: item.lineNo, salesOrderItemId: item.salesOrderItemId,
                        materialId: item.materialId, quantity: item.quantity
                    }));
                });
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '发货单加载失败 (' + error.status + ')');
            });

            win.show();
        }

        // 过账：高风险动作，二次确认后带新 commandId 与当前 revision 走乐观并发
        function postDelivery(record) {
            Ext.Msg.confirm('发货过账',
                '确定对发货单「' + Ext.String.htmlEncode(record.get('deliveryNo')) + '」过账？过账后扣减库存且不可撤销。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/erp/deliveries/' + record.get('id') + '/post',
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

        // 新增发货：选销售订单→拉其明细行→逐行填"本次发货数量"→选仓库
        function openEditor() {
            var orderCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: deliverableOrders},
                    emptyText: '请选择销售订单',
                    listeners: {
                        select: function (combo, selected) {
                            loadOrderLines(selected[0].get('value'));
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
                    emptyText: '请选择发货仓库'
                });

            var formPanel = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                defaults: {msgTarget: 'under'},
                items: [{
                    layout: 'column',
                    border: false,
                    defaults: {labelWidth: 80, msgTarget: 'under'},
                    items: [{
                        xtype: 'combobox',
                        columnWidth: 0.5,
                        name: 'salesOrderId',
                        fieldLabel: '销售订单',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择销售订单',
                        store: orderCombo.getStore()
                    }, {
                        xtype: 'combobox',
                        columnWidth: 0.5,
                        name: 'warehouseId',
                        fieldLabel: '发货仓库',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择发货仓库',
                        store: warehouseCombo.getStore()
                    }]
                }]
            });

            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['salesOrderItemId', 'materialId', 'quantity', 'deliveredQty', 'shipQty']
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    emptyText: '先选择销售订单，其可发货明细行会载入此处',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '物料',
                    dataIndex: 'materialId',
                    width: 260,
                    renderer: materialText
                }, {
                    xtype: 'numbercolumn',
                    text: '订单数量',
                    dataIndex: 'quantity',
                    width: 110,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '已发货',
                    dataIndex: 'deliveredQty',
                    width: 110,
                    format: '0.0000'
                }, {
                    text: '本次发货数量',
                    dataIndex: 'shipQty',
                    width: 140,
                    editor: {xtype: 'numberfield', minValue: 0, decimalPrecision: 4, allowBlank: true},
                    renderer: function (value, meta, record) {
                        var remaining = Number(record.get('quantity')) - Number(record.get('deliveredQty'));

                        return (value || value === 0)
                            ? Ext.util.Format.number(value, '0.0000')
                            : '<span class="hui-cell-sub">≤ ' + Ext.util.Format.number(remaining, '0.0000') + '</span>';
                    }
                }]
            });

            function loadOrderLines(orderId) {
                lineStore.removeAll();
                if (!orderId) {
                    return;
                }
                lineGrid.setLoading(true);
                Hui.util.Api.request({url: 'admin/erp/sales-orders/' + orderId, method: 'GET'}).then(function (detail) {
                    Ext.each(detail.items || [], function (item) {
                        lineStore.add(Ext.create('Ext.data.Model', {
                            salesOrderItemId: item.id, materialId: item.materialId,
                            quantity: item.quantity, deliveredQty: item.deliveredQty, shipQty: null
                        }));
                    });
                    lineGrid.setLoading(false);
                }).catch(function (error) {
                    lineGrid.setLoading(false);
                    Ext.toast(error.title || '销售订单明细加载失败 (' + error.status + ')');
                });
            }

            function validateLines() {
                var lines = lineStore.getRange(),
                    picked = 0;

                if (!lines.length) {
                    return '请先选择销售订单以载入可发货明细行';
                }
                for (var index = 0; index < lines.length; index++) {
                    var line = lines[index],
                        remaining = Number(line.get('quantity')) - Number(line.get('deliveredQty')),
                        shipQty = line.get('shipQty');

                    if (shipQty === null || shipQty === '' || shipQty === 0) {
                        continue;
                    }
                    picked += 1;
                    if (!(shipQty > 0)) {
                        return '第 ' + (index + 1) + ' 行发货数量必须大于 0';
                    }
                    if (shipQty > remaining) {
                        return '第 ' + (index + 1) + ' 行发货数量超过订单剩余 ' + Ext.util.Format.number(remaining, '0.0000');
                    }
                }
                if (!picked) {
                    return '请至少填写一行本次发货数量';
                }
                return null;
            }

            var win = Ext.create('Ext.window.Window', {
                title: '新增销售发货单',
                width: 820,
                height: 540,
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
                    var shipQty = line.get('shipQty');

                    if (shipQty !== null && shipQty !== '' && shipQty > 0) {
                        items.push({salesOrderItemId: line.get('salesOrderItemId'), quantity: shipQty});
                    }
                });

                return {
                    salesOrderId: values.salesOrderId,
                    warehouseId: values.warehouseId,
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
                    url: 'admin/erp/deliveries/save',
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

            basic.setValues({salesOrderId: '', warehouseId: ''});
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
                postDelivery(record);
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
                text: '新增发货单',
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
