/**
 * 库存流水：只读台账（查询条 + 服务端分页主表）。
 * 字段与 Core 的 ErpInventoryFlowDto / ErpStockQuery 对齐；流水无详情/写端点，故无操作列。
 * 查询按 OrgId + warehouseId + materialId（ErpStockQuery 不吃 status），排序按 postedAt 倒序；数量/金额带符号（入库为正、出库为负）。重台账默认不自动加载。
 */
Ext.define('Hui.view.erp.stock.Flows', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-stock-flows',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.component.PagingBar',
        'Hui.util.Api'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            warehouseMap = {},
            materialMap = {};

        var FLOW_TEXT = {
            PURCHASE_IN: '采购入库',
            SALE_OUT: '销售出库',
            TRANSFER_IN: '调拨入库',
            TRANSFER_OUT: '调拨出库'
        };

        function renderFlowType(value) {
            var isIn = /_IN$/.test(value);

            return '<span class="hui-tag ' + (isIn ? 'hui-tag-ok' : 'hui-tag-warn') + '">' +
                Ext.String.htmlEncode(FLOW_TEXT[value] || value || '—') + '</span>';
        }

        function warehouseText(value) {
            return warehouseMap[value] ? Ext.String.htmlEncode(warehouseMap[value]) : '—';
        }

        function materialText(value) {
            return materialMap[value] ? Ext.String.htmlEncode(materialMap[value]) : '—';
        }

        function renderSignedQty(value) {
            var n = Number(value);

            return '<span style="color:' + (n < 0 ? '#c0392b' : '#2e7d32') + '">' +
                (n > 0 ? '+' : '') + Ext.util.Format.number(n, '0.0000') + '</span>';
        }

        function money(value) {
            return Ext.util.Format.number(Number(value), '0,000.00');
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        //#region 查询控件
        var S_Warehouse = Ext.create('Ext.form.field.ComboBox', {
                width: 180,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部仓库'}]},
                value: ''
            }),
            S_Material = Ext.create('Ext.form.field.ComboBox', {
                width: 220,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部物料'}]},
                value: ''
            });

        function GetSearch() {
            return {
                warehouseId: S_Warehouse.getValue() || '',
                materialId: S_Material.getValue() || ''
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
            fields: ['id', 'warehouseId', 'materialId', 'flowType', 'quantity', 'amount',
                'qtyAfter', 'amountAfter', 'postedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/inventory/flows'),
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
                text: '过账时间',
                dataIndex: 'postedAt',
                width: 150,
                renderer: fmtDateTime
            }, {
                text: '仓库',
                dataIndex: 'warehouseId',
                width: 160,
                renderer: warehouseText
            }, {
                text: '物料',
                dataIndex: 'materialId',
                width: 220,
                renderer: materialText
            }, {
                text: '类型',
                dataIndex: 'flowType',
                width: 100,
                renderer: renderFlowType
            }, {
                text: '数量',
                dataIndex: 'quantity',
                width: 110,
                align: 'right',
                renderer: renderSignedQty
            }, {
                text: '金额',
                dataIndex: 'amount',
                width: 120,
                align: 'right',
                renderer: money
            }, {
                text: '结存数量',
                dataIndex: 'qtyAfter',
                width: 110,
                align: 'right',
                renderer: function (value) {
                    return Ext.util.Format.number(Number(value), '0.0000');
                }
            }, {
                text: '结存金额',
                dataIndex: 'amountAfter',
                width: 120,
                align: 'right',
                renderer: money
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
            S_Warehouse.setValue('');
            S_Material.setValue('');
            m_store.removeAll();
        }

        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/warehouses?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/materials?enabled=true&pageIndex=1&pageSize=500'})
            ]).then(function (results) {
                var warehouses = (results[0] && results[0].items) || [],
                    materials = (results[1] && results[1].items) || [];

                warehouseMap = {};
                Ext.each(warehouses, function (item) {
                    warehouseMap[item.id] = item.name + '（' + item.code + '）';
                });
                materialMap = {};
                Ext.each(materials, function (item) {
                    materialMap[item.id] = item.name + '（' + item.code + '）';
                });

                S_Warehouse.getStore().loadData([{value: '', text: '全部仓库'}].concat(
                    Ext.Array.map(warehouses, function (item) {
                        return {value: item.id, text: item.name + '（' + item.code + '）'};
                    })));
                S_Material.getStore().loadData([{value: '', text: '全部物料'}].concat(
                    Ext.Array.map(materials, function (item) {
                        return {value: item.id, text: item.name + '（' + item.code + '）'};
                    })));
            }, function () {
                // 候选拉不到只影响下拉与名称回显，主表仍可手动输入条件查询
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
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Warehouse, S_Material, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            loadSources();
        });
    }
});
