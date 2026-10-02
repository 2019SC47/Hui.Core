/**
 * 库存余额：只读台账（查询条 + 服务端分页主表）。
 * 字段与 Core 的 ErpInventoryDto / ErpStockQuery 对齐；余额投影无 id、Core 无详情/写端点，故无操作列、无详情弹窗。
 * 查询按 OrgId + warehouseId + materialId（ErpStockQuery 不吃 status），排序按 warehouseId→materialId；重台账默认不自动加载，用户填条件再点"查询"。
 */
Ext.define('Hui.view.erp.stock.Inventory', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-stock-inventory',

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

        function warehouseText(value) {
            return warehouseMap[value] ? Ext.String.htmlEncode(warehouseMap[value]) : '—';
        }

        function materialText(value) {
            return materialMap[value] ? Ext.String.htmlEncode(materialMap[value]) : '—';
        }

        function money(value) {
            return Ext.util.Format.number(Number(value), '0,000.00');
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
            pageSize: 20,
            fields: ['warehouseId', 'materialId', 'onHandQty', 'reservedQty', 'availableQty', 'inventoryAmount', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/inventory'),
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
                text: '仓库',
                dataIndex: 'warehouseId',
                width: 180,
                renderer: warehouseText
            }, {
                text: '物料',
                dataIndex: 'materialId',
                width: 240,
                renderer: materialText
            }, {
                xtype: 'numbercolumn',
                text: '在库数量',
                dataIndex: 'onHandQty',
                width: 110,
                format: '0.0000'
            }, {
                xtype: 'numbercolumn',
                text: '预留数量',
                dataIndex: 'reservedQty',
                width: 110,
                format: '0.0000'
            }, {
                xtype: 'numbercolumn',
                text: '可用数量',
                dataIndex: 'availableQty',
                width: 110,
                format: '0.0000'
            }, {
                text: '库存金额',
                dataIndex: 'inventoryAmount',
                width: 130,
                align: 'right',
                renderer: money
            }, {
                text: '版本',
                dataIndex: 'revision',
                width: 70,
                align: 'center'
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
