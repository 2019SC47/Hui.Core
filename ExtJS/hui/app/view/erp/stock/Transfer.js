/**
 * 仓间调拨：查询条 + 主表（服务端分页）+ 只读详情弹窗 + 新增调拨弹窗 + 过账/取消动作。
 * 字段与 Core 的 ErpStockTransferDto / ErpStockTransferLineDto / Create/Post/CancelErpStockTransferInput 对齐。
 * 调拨只有 create + cancel + post（无编辑/删除）；DRAFT 行给「过账」(高风险 erp.stock.transfer.post，无该动作码时不渲染入口) 与「取消」，POSTED/CANCELED 只读。
 * 过账/取消都走乐观并发 expectedRevision（过账另带 commandId）；调出仓与调入仓不能相同，行按物料+数量。
 */
Ext.define('Hui.view.erp.stock.Transfer', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-stock-transfer',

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
            warehouseMap = {},
            warehouseCandidates = [],
            materialMap = {},
            materialCandidates = [];

        var STATUS_TEXT = {
            DRAFT: '草稿',
            POSTED: '已过账',
            CANCELED: '已取消'
        };

        function renderStatus(value) {
            var tag = value === 'POSTED' ? 'hui-tag-ok'
                : value === 'CANCELED' ? 'hui-tag-off' : 'hui-tag-warn';

            return '<span class="hui-tag ' + tag + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function warehouseText(value) {
            return warehouseMap[value] ? Ext.String.htmlEncode(warehouseMap[value]) : '—';
        }

        function materialText(value) {
            return materialMap[value]
                ? Ext.String.htmlEncode(materialMap[value]) : '<span class="hui-cell-sub">（未选）</span>';
        }

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        function can(code) {
            return !!(window.AppPermissions && window.AppPermissions.can(code));
        }

        //#region 查询控件
        // Core 的 ErpStockTransferQuery 按 OrgId + fromWarehouseId + toWarehouseId + status 过滤，无 keyword
        var S_From = Ext.create('Ext.form.field.ComboBox', {
                width: 160,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部调出仓'}]},
                value: ''
            }),
            S_To = Ext.create('Ext.form.field.ComboBox', {
                width: 160,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部调入仓'}]},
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
                        {value: 'POSTED', text: '已过账'}, {value: 'CANCELED', text: '已取消'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                fromWarehouseId: S_From.getValue() || '',
                toWarehouseId: S_To.getValue() || '',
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
            pageSize: 100,
            fields: ['id', 'transferNo', 'fromWarehouseId', 'toWarehouseId', 'status', 'remark',
                'createdAt', 'postedAt', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/stock-transfers'),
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
                text: '调拨单号',
                dataIndex: 'transferNo',
                width: 170
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '调出仓',
                dataIndex: 'fromWarehouseId',
                width: 160,
                renderer: warehouseText
            }, {
                text: '调入仓',
                dataIndex: 'toWarehouseId',
                width: 160,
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
                text: '操作', width: 150, menuDisabled: true,
                renderer: function (value, meta, record) {
                    if (record.get('status') === 'DRAFT') {
                        // 过账是独立动作码 erp.stock.transfer.post（039 第五组 UPDATE），取消仍只需菜单码
                        var post = can('erp.stock.transfer.post')
                            ? '<a class="hui-link" data-act="post">过账</a>'
                            : '<span class="hui-cell-sub">无过账权限</span>';

                        return post + '<span class="hui-col-sep">|</span>' +
                            '<a class="hui-link" data-act="cancel">取消</a><span class="hui-col-sep">|</span>' +
                            '<a class="hui-link" data-act="detail">详情</a>';
                    }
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
            S_From.setValue('');
            S_To.setValue('');
            S_Status.setValue('');
            Search();
        }

        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/warehouses?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/materials?enabled=true&pageIndex=1&pageSize=500'})
            ]).then(function (results) {
                var warehouses = (results[0] && results[0].items) || [],
                    materials = (results[1] && results[1].items) || [];

                warehouseMap = {};
                warehouseCandidates = [{value: '', text: '全部仓库'}];
                Ext.each(warehouses, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    warehouseMap[item.id] = text;
                    warehouseCandidates.push({value: item.id, text: text});
                });
                S_From.getStore().loadData([{value: '', text: '全部调出仓'}].concat(warehouseCandidates.slice(1)));
                S_To.getStore().loadData([{value: '', text: '全部调入仓'}].concat(warehouseCandidates.slice(1)));

                materialMap = {};
                materialCandidates = [];
                Ext.each(materials, function (item) {
                    materialMap[item.id] = item.name + '（' + item.code + '）';
                    materialCandidates.push({value: item.id, text: materialMap[item.id]});
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响仓库/物料名回显与新增下拉，主表照常浏览
            });
        }

        function openDetail(record) {
            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['lineNo', 'materialId', 'quantity']
            });

            var head = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                border: false,
                defaults: {xtype: 'displayfield', width: 280},
                items: [
                    {name: 'transferNo', fieldLabel: '调拨单号'},
                    {name: 'from', fieldLabel: '调出仓'},
                    {name: 'to', fieldLabel: '调入仓'},
                    {name: 'status', fieldLabel: '状态'},
                    {name: 'remark', fieldLabel: '备注'},
                    {name: 'createdAt', fieldLabel: '创建时间'},
                    {name: 'postedAt', fieldLabel: '过账时间'},
                    {name: 'revision', fieldLabel: '已修改次数'}
                ]
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '该调拨单没有明细行',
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
                    width: 280,
                    renderer: materialText
                }, {
                    xtype: 'numbercolumn',
                    text: '数量',
                    dataIndex: 'quantity',
                    width: 120,
                    format: '0.0000'
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '调拨单详情 · ' + record.get('transferNo'),
                width: 820,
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
            Hui.util.Api.request({url: 'admin/erp/stock-transfers/' + record.get('id'), method: 'GET'}).then(function (detail) {
                head.getForm().setValues({
                    transferNo: detail.transferNo,
                    from: warehouseMap[detail.fromWarehouseId] || '—',
                    to: warehouseMap[detail.toWarehouseId] || '—',
                    status: STATUS_TEXT[detail.status] || detail.status || '—',
                    remark: detail.remark || '—',
                    createdAt: fmtDateTime(detail.createdAt),
                    postedAt: fmtDateTime(detail.postedAt),
                    revision: String(detail.revision)
                });
                Ext.each(detail.items || [], function (item) {
                    lineStore.add(Ext.create('Ext.data.Model', {
                        lineNo: item.lineNo, materialId: item.materialId, quantity: item.quantity
                    }));
                });
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '调拨单加载失败 (' + error.status + ')');
            });

            win.show();
        }

        // 过账：高风险动作，带新 commandId 与当前 revision 走乐观并发
        function postTransfer(record) {
            Ext.Msg.confirm('调拨过账',
                '确定对调拨单「' + Ext.String.htmlEncode(record.get('transferNo')) + '」过账？过账后调出仓扣减、调入仓增加且不可撤销。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/erp/stock-transfers/' + record.get('id') + '/post',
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

        // 取消：普通操作（复用页面权限），只带 expectedRevision
        function cancelTransfer(record) {
            Ext.Msg.confirm('取消调拨',
                '确定取消调拨单「' + Ext.String.htmlEncode(record.get('transferNo')) + '」？',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/erp/stock-transfers/' + record.get('id') + '/cancel',
                        method: 'POST',
                        data: {expectedRevision: record.get('revision')}
                    }).then(function () {
                        Ext.toast('已取消');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '取消失败 (' + error.status + ')');
                    });
                });
        }

        function openEditor() {
            var fromCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: warehouseCandidates.slice(1)}
                }),
                toCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: warehouseCandidates.slice(1)}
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
                        name: 'fromWarehouseId',
                        fieldLabel: '调出仓',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择调出仓',
                        store: fromCombo.getStore()
                    }, {
                        xtype: 'combobox',
                        columnWidth: 0.5,
                        name: 'toWarehouseId',
                        fieldLabel: '调入仓',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择调入仓',
                        store: toCombo.getStore()
                    }]
                }, {
                    xtype: 'textareafield',
                    name: 'remark',
                    fieldLabel: '备注',
                    labelWidth: 72,
                    anchor: '100%',
                    height: 52,
                    maxLength: 500
                }]
            });

            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['materialId', 'quantity']
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '点"加一行"添加调拨明细',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '物料',
                    dataIndex: 'materialId',
                    width: 300,
                    editor: materialCombo,
                    renderer: materialText
                }, {
                    xtype: 'numbercolumn',
                    text: '数量',
                    dataIndex: 'quantity',
                    width: 140,
                    format: '0.0000',
                    editor: {xtype: 'numberfield', minValue: 0.0001, decimalPrecision: 4, allowBlank: false}
                }]
            });

            function addLine() {
                lineStore.add(Ext.create('Ext.data.Model', {materialId: null, quantity: 1}));
            }

            function removeLines() {
                var selected = lineGrid.getSelectionModel().getSelection();

                if (!selected.length) {
                    Ext.toast('先勾选要删除的明细行');
                    return;
                }
                lineStore.remove(selected);
            }

            function isFourDecimals(value) {
                var n = Number(value);

                return !isNaN(n) && Math.abs(n - Number(n.toFixed(4))) < 1e-9;
            }

            function validateLines() {
                var lines = lineStore.getRange();

                if (!lines.length) {
                    return '调拨明细至少一行';
                }
                for (var index = 0; index < lines.length; index++) {
                    var line = lines[index],
                        quantity = Number(line.get('quantity'));

                    if (!line.get('materialId')) {
                        return '第 ' + (index + 1) + ' 行未选择物料';
                    }
                    if (!(quantity > 0) || !isFourDecimals(quantity)) {
                        return '第 ' + (index + 1) + ' 行数量必须大于 0 且最多四位小数';
                    }
                }
                return null;
            }

            var win = Ext.create('Ext.window.Window', {
                title: '新增调拨单',
                width: 820,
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
                    items.push({materialId: line.get('materialId'), quantity: line.get('quantity') || 0});
                });

                return {
                    fromWarehouseId: values.fromWarehouseId,
                    toWarehouseId: values.toWarehouseId,
                    remark: (values.remark || '').trim() || null,
                    items: items
                };
            }

            function save(button) {
                var values, lineError;

                if (!basic.isValid()) {
                    return;
                }
                values = basic.getValues();
                if (values.fromWarehouseId === values.toWarehouseId) {
                    Ext.toast('调出仓库和调入仓库不能相同');
                    return;
                }
                lineError = validateLines();
                if (lineError) {
                    Ext.toast(lineError);
                    return;
                }
                button.setDisabled(true).setText('保存中...');

                Hui.util.Api.request({
                    url: 'admin/erp/stock-transfers/save',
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

            basic.setValues({fromWarehouseId: '', toWarehouseId: '', remark: ''});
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
                postTransfer(record);
            } else if (target.getAttribute('data-act') === 'cancel') {
                cancelTransfer(record);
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
                text: '新增调拨单',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: openEditor
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_From, S_To, S_Status, searchBtn, resetBtn]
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
