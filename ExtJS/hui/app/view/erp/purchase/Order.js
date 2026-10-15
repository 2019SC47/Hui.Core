/**
 * 采购订单：查询条 + 主表（服务端分页）+ 弹窗编辑（单据头 + 明细行内编辑 + 请购/报价来源）。
 * 字段与 Core 的 ErpDocumentListDto / ErpPurchaseOrderDetailDto / SaveErpPurchaseOrderInput 对齐。
 * Core 对订单行有两条硬约束：请购来源数量必须等于该行数量且来源不重复；无请购来源的行必须填直采原因。
 * 选了报价来源的行，其请购分配只能取自该报价对应询价的请购来源，所以分配窗会先按报价反查允许的请购行。
 */
Ext.define('Hui.view.erp.purchase.Order', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-purchase-order',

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
            supplierCandidates = [],
            currencyCandidates = [],
            materialMap = {},
            materialCandidates = [];

        // 采购订单不经 APPROVED：草稿经 Workflow V2 审批后直接进 OPEN，收货链再推进到已收货/已关闭
        var STATUS_TEXT = {
            DRAFT: '草稿',
            PENDING_APPROVAL: '审批中',
            OPEN: '进行中',
            PARTIALLY_RECEIVED: '部分收货',
            RECEIVED: '已收货',
            CLOSED: '已关闭',
            RETURNED: '已退回',
            REJECTED: '已驳回',
            CANCELED: '已取消',
            TERMINATED: '已终止'
        };
        var STATUS_TAG = {
            DRAFT: 'hui-tag-warn',
            PENDING_APPROVAL: 'hui-tag-warn',
            RETURNED: 'hui-tag-warn',
            REJECTED: 'hui-tag-off',
            CANCELED: 'hui-tag-off',
            TERMINATED: 'hui-tag-off'
        };

        function renderStatus(value) {
            return '<span class="hui-tag ' + (STATUS_TAG[value] || 'hui-tag-ok') + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function fmtDate(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d') : '—';
        }

        function projectText(value) {
            var project = value ? Ext.Array.findBy(projectCandidates, function (item) {
                return item.value === value;
            }) : null;

            return project ? Ext.String.htmlEncode(project.text) : '—';
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '订单号',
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
                    data: [{value: '', text: '全部状态'}, {value: 'DRAFT', text: '草稿'}]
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
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'documentNo', 'status', 'projectId', 'supplierName', 'createdAt', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/purchase-orders'),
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
                text: '订单号',
                dataIndex: 'documentNo',
                width: 170
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '供应商',
                dataIndex: 'supplierName',
                width: 180,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                })
            }, {
                text: '项目',
                dataIndex: 'projectId',
                width: 180,
                renderer: projectText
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

        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/projects?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/suppliers?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/currencies?enabled=true'}),
                Hui.util.Api.request({url: 'admin/erp/materials?enabled=true&pageIndex=1&pageSize=500'})
            ]).then(function (results) {
                var projects = (results[0] && results[0].items) || [],
                    suppliers = (results[1] && results[1].items) || [],
                    currencies = results[2] || [],
                    materials = (results[3] && results[3].items) || [];

                projectCandidates = [];
                Ext.each(projects, function (item) {
                    projectCandidates.push({value: item.id, text: item.name + '（' + item.projectNo + '）'});
                });

                supplierCandidates = [];
                Ext.each(suppliers, function (item) {
                    supplierCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                });

                currencyCandidates = [];
                Ext.each(currencies, function (item) {
                    currencyCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                });

                materialMap = {};
                materialCandidates = [];
                Ext.each(materials, function (item) {
                    materialMap[item.id] = item.name + '（' + item.code + '）';
                    materialCandidates.push({value: item.id, text: materialMap[item.id]});
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响弹窗下拉与项目名回显，主表照常浏览
            });
        }

        // 请购来源分配：候选来自已批准请购的可用行；带报价来源的行只保留该报价询价的请购来源
        function openAllocator(lineRecord, onDone) {
            var materialId = lineRecord.get('materialId');

            if (!materialId) {
                Ext.toast('先给该行选择物料');
                return;
            }

            var allocStore = Ext.create('Ext.data.JsonStore', {
                fields: ['requestId', 'requestNo', 'requestItemId', 'lineNo', 'materialName',
                    'quantity', 'availableQuantity', 'allocQty'],
                proxy: {type: 'memory'}
            });

            var allocGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: allocStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '该物料没有可分配的已批准请购',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '请购单号',
                    dataIndex: 'requestNo',
                    width: 160
                }, {
                    text: '行号',
                    dataIndex: 'lineNo',
                    width: 60,
                    align: 'center'
                }, {
                    text: '可分配数量',
                    dataIndex: 'availableQuantity',
                    width: 110,
                    align: 'right',
                    renderer: function (value) {
                        return Ext.util.Format.number(value, '0.0000');
                    }
                }, {
                    xtype: 'numbercolumn',
                    text: '本次分配',
                    dataIndex: 'allocQty',
                    width: 120,
                    format: '0.0000',
                    editor: {xtype: 'numberfield', minValue: 0, decimalPrecision: 4, allowBlank: true}
                }]
            });

            var hint = Ext.create('Ext.Component', {
                cls: 'hui-page-desc',
                html: '本次分配合计必须等于该行数量 ' + Ext.util.Format.number(lineRecord.get('orderedQty'), '0.0000') +
                    '；不分配则该行不计请购来源，需在单据头填直采原因。'
            });

            var win = Ext.create('Ext.window.Window', {
                title: '请购来源分配 · ' + (materialMap[materialId] || ''),
                width: 720,
                height: 460,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [{
                    xtype: 'panel',
                    border: false,
                    padding: 8,
                    layout: {type: 'vbox', align: 'stretch'},
                    items: [hint, allocGrid]
                }],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '确定',
                    handler: function () {
                        var rows = allocStore.getRange(),
                            allocations = [],
                            total = 0;

                        Ext.each(rows, function (row) {
                            if (row.get('allocQty') > 0) {
                                allocations.push({
                                    requestItemId: row.get('requestItemId'),
                                    quantity: row.get('allocQty')
                                });
                                total += row.get('allocQty');
                            }
                        });
                        if (allocations.length && Math.abs(total - lineRecord.get('orderedQty')) > 0.0001) {
                            Ext.toast('分配合计 ' + Ext.util.Format.number(total, '0.0000') + ' 与该行数量不一致');
                            return;
                        }
                        lineRecord.set('requestAllocations', allocations);
                        win.close();
                        onDone();
                    }
                }]
            });

            var existing = lineRecord.get('requestAllocations') || [],
                quotationId = lineRecord.get('quotationId'),
                quotationItemId = lineRecord.get('quotationItemId');

            function loadCandidates(allowedIds) {
                return Hui.util.Api.request({
                    url: 'admin/erp/purchase-requests/source-candidates?materialId=' + materialId +
                        '&pageIndex=1&pageSize=200',
                    method: 'GET'
                }).then(function (page) {
                    var used = {},
                        rows;

                    Ext.each(existing, function (item) {
                        used[item.requestItemId] = item.quantity;
                    });
                    rows = Ext.Array.filter((page && page.items) || [], function (candidate) {
                        return !allowedIds || allowedIds[candidate.requestItemId];
                    });
                    Ext.each(rows, function (candidate) {
                        allocStore.add(Ext.create('Ext.data.Model', {
                            requestId: candidate.requestId,
                            requestNo: candidate.requestNo,
                            requestItemId: candidate.requestItemId,
                            lineNo: candidate.lineNo,
                            materialName: candidate.materialName,
                            quantity: candidate.quantity,
                            availableQuantity: candidate.availableQuantity,
                            allocQty: used[candidate.requestItemId] || 0
                        }));
                    });
                    if (allowedIds && !rows.length) {
                        hint.setHtml('该报价对应的询价没有可用的请购来源，请先清除报价来源或改选报价。');
                    }
                });
            }

            // 带报价来源时，先按 报价→询价→询价来源 反查出允许的请购行，再据此过滤候选
            var resolveAllowed = quotationId && quotationItemId
                ? Hui.util.Api.request({url: 'admin/erp/quotations/' + quotationId, method: 'GET'})
                    .then(function (quotation) {
                        var quotationItem = Ext.Array.findBy(quotation.items || [], function (item) {
                            return item.id === quotationItemId;
                        });

                        if (!quotationItem) {
                            return null;
                        }
                        return Hui.util.Api.request({
                            url: 'admin/erp/inquiries/' + quotation.inquiryId,
                            method: 'GET'
                        }).then(function (inquiry) {
                            var inquiryItem = Ext.Array.findBy(inquiry.items || [], function (item) {
                                    return item.id === quotationItem.inquiryItemId;
                                }),
                                allowed = {};

                            Ext.each((inquiryItem && inquiryItem.requestAllocations) || [], function (item) {
                                allowed[item.requestItemId] = true;
                            });
                            return allowed;
                        });
                    })
                : Promise.resolve(null);

            win.setLoading(true);
            resolveAllowed.then(loadCandidates).then(function () {
                win.setLoading(false);
            }, function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '来源候选加载失败 (' + error.status + ')');
            });

            win.show();
        }

        // 报价来源：按 物料 + 表头供应商 取已提交且未过期的报价明细，选中后回填单价与税率
        function openQuotationPicker(lineRecord, supplierId, onDone) {
            var materialId = lineRecord.get('materialId');

            if (!materialId) {
                Ext.toast('先给该行选择物料');
                return;
            }
            if (!supplierId) {
                Ext.toast('先在单据头选择供应商');
                return;
            }

            var pickStore = Ext.create('Ext.data.JsonStore', {
                fields: ['quotationId', 'quotationNo', 'quotationItemId', 'quantity',
                    'availableQuantity', 'unitPrice', 'taxRate'],
                proxy: {type: 'memory'}
            });

            var pickGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: pickStore,
                selModel: {mode: 'SINGLE'},
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '该物料下没有可用的报价（需已提交、未过期、供应商一致）',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '报价单号',
                    dataIndex: 'quotationNo',
                    width: 170
                }, {
                    xtype: 'numbercolumn',
                    text: '报价数量',
                    dataIndex: 'quantity',
                    width: 110,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '可下单数量',
                    dataIndex: 'availableQuantity',
                    width: 110,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '单价',
                    dataIndex: 'unitPrice',
                    width: 110,
                    format: '0.0000'
                }, {
                    xtype: 'numbercolumn',
                    text: '税率',
                    dataIndex: 'taxRate',
                    width: 90,
                    format: '0.0000'
                }]
            });

            var hint = Ext.create('Ext.Component', {
                cls: 'hui-page-desc',
                html: '选中一条报价来源会回填单价与税率；该行的请购分配将只允许取自这张报价对应的询价来源。'
            });

            var win = Ext.create('Ext.window.Window', {
                title: '报价来源 · ' + (materialMap[materialId] || ''),
                width: 760,
                height: 440,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [{
                    xtype: 'panel',
                    border: false,
                    padding: 8,
                    layout: {type: 'vbox', align: 'stretch'},
                    items: [hint, pickGrid]
                }],
                buttons: [{
                    text: '清除来源',
                    handler: function () {
                        lineRecord.set({
                            quotationId: null,
                            quotationItemId: null,
                            quotationNo: null
                        });
                        win.close();
                        onDone();
                    }
                }, {
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '确定',
                    handler: function () {
                        var selected = pickGrid.getSelectionModel().getSelection();

                        if (!selected.length) {
                            Ext.toast('先选中一条报价来源');
                            return;
                        }
                        lineRecord.set({
                            quotationId: selected[0].get('quotationId'),
                            quotationItemId: selected[0].get('quotationItemId'),
                            quotationNo: selected[0].get('quotationNo'),
                            unitPrice: selected[0].get('unitPrice'),
                            taxRate: selected[0].get('taxRate')
                        });
                        win.close();
                        onDone();
                    }
                }]
            });

            win.setLoading(true);
            Hui.util.Api.request({
                url: 'admin/erp/quotations/source-candidates?materialId=' + materialId +
                    '&supplierId=' + supplierId + '&pageIndex=1&pageSize=200',
                method: 'GET'
            }).then(function (page) {
                Ext.each((page && page.items) || [], function (candidate) {
                    pickStore.add(Ext.create('Ext.data.Model', {
                        quotationId: candidate.quotationId,
                        quotationNo: candidate.quotationNo,
                        quotationItemId: candidate.quotationItemId,
                        quantity: candidate.quantity,
                        availableQuantity: candidate.availableQuantity,
                        unitPrice: candidate.unitPrice,
                        taxRate: candidate.taxRate
                    }));
                });
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '报价候选加载失败 (' + error.status + ')');
            });

            win.show();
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
                    store: {fields: ['value', 'text'],
                        data: Ext.Array.merge([{value: '', text: '（不选）'}], projectCandidates)}
                }),
                supplierCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: supplierCandidates}
                }),
                currencyCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: currencyCandidates}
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
                        columnWidth: 0.34,
                        name: 'projectId',
                        fieldLabel: '项目',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        store: projectCombo.getStore()
                    }, {
                        xtype: 'combobox',
                        columnWidth: 0.33,
                        name: 'supplierId',
                        fieldLabel: '供应商',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择供应商',
                        store: supplierCombo.getStore()
                    }, {
                        xtype: 'combobox',
                        columnWidth: 0.33,
                        name: 'currencyId',
                        fieldLabel: '币种',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择币种',
                        store: currencyCombo.getStore()
                    }]
                }, {
                    xtype: 'datefield',
                    name: 'expectedDate',
                    fieldLabel: '预计到货',
                    labelWidth: 72,
                    format: 'Y-m-d',
                    submitFormat: 'Y-m-d'
                }, {
                    xtype: 'textareafield',
                    name: 'directPurchaseReason',
                    fieldLabel: '直采原因',
                    labelWidth: 72,
                    anchor: '100%',
                    height: 52,
                    maxLength: 1000
                }]
            });

            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['id', 'materialId', 'orderedQty', 'unitPrice', 'taxRate', 'expectedDate',
                    'remark', 'quotationId', 'quotationItemId', 'quotationNo', 'requestAllocations']
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '点"加一行"添加订单明细',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '物料',
                    dataIndex: 'materialId',
                    width: 200,
                    editor: materialCombo,
                    renderer: function (value) {
                        return materialMap[value]
                            ? Ext.String.htmlEncode(materialMap[value]) : '<span class="hui-cell-sub">（未选）</span>';
                    }
                }, {
                    xtype: 'numbercolumn',
                    text: '数量',
                    dataIndex: 'orderedQty',
                    width: 100,
                    format: '0.0000',
                    editor: {xtype: 'numberfield', minValue: 0.0001, decimalPrecision: 4, allowBlank: false}
                }, {
                    xtype: 'numbercolumn',
                    text: '单价',
                    dataIndex: 'unitPrice',
                    width: 110,
                    format: '0.0000',
                    editor: {xtype: 'numberfield', minValue: 0, decimalPrecision: 4, allowBlank: false}
                }, {
                    xtype: 'numbercolumn',
                    text: '税率',
                    dataIndex: 'taxRate',
                    width: 90,
                    format: '0.0000',
                    editor: {xtype: 'numberfield', minValue: 0, maxValue: 1, decimalPrecision: 4}
                }, {
                    text: '预计到货',
                    dataIndex: 'expectedDate',
                    width: 115,
                    editor: {xtype: 'datefield', format: 'Y-m-d', submitFormat: 'Y-m-d'},
                    renderer: function (value) {
                        return fmtDate(value);
                    }
                }, {
                    text: '报价来源',
                    dataIndex: 'quotationNo',
                    width: 130,
                    menuDisabled: true,
                    renderer: function (value, meta, record) {
                        return '<a class="hui-link" data-act="quote">' +
                            (value ? Ext.String.htmlEncode(value) : '选择') + '</a>';
                    }
                }, {
                    text: '请购来源',
                    dataIndex: 'requestAllocations',
                    width: 100,
                    menuDisabled: true,
                    renderer: function (value) {
                        var count = (value && value.length) || 0;

                        return '<a class="hui-link" data-act="alloc">' + (count ? count + ' 项' : '分配') + '</a>';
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
                    orderedQty: 1,
                    unitPrice: 0,
                    taxRate: 0,
                    expectedDate: null,
                    remark: null,
                    quotationId: null,
                    quotationItemId: null,
                    quotationNo: null,
                    requestAllocations: []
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

            // 换物料后原来的请购/报价来源都失效，直接清掉，避免保存时被 Core 判物料不一致
            lineGrid.on('edit', function (editor, context) {
                if (context.field !== 'materialId') {
                    return;
                }
                context.record.set({
                    quotationId: null,
                    quotationItemId: null,
                    quotationNo: null,
                    requestAllocations: []
                });
                lineGrid.getView().refresh();
            });

            lineGrid.on('cellclick', function (grid, cell, colIdx, lineRecord, tr, rowIndex, event) {
                var target = event.getTarget('[data-act]', 10);

                if (!target) {
                    return;
                }
                if (target.getAttribute('data-act') === 'alloc') {
                    openAllocator(lineRecord, function () {
                        lineGrid.getView().refresh();
                    });
                } else if (target.getAttribute('data-act') === 'quote') {
                    openQuotationPicker(lineRecord, basic.getValues().supplierId, function () {
                        lineGrid.getView().refresh();
                    });
                }
            });

            function validateLines() {
                var lines = lineStore.getRange(),
                    hasDirectLine = false;

                if (!lines.length) {
                    return '订单明细至少一行';
                }
                for (var index = 0; index < lines.length; index++) {
                    var line = lines[index],
                        allocations = line.get('requestAllocations') || [],
                        total = 0,
                        seen = {};

                    if (!line.get('materialId')) {
                        return '第 ' + (index + 1) + ' 行未选择物料';
                    }
                    if (!(line.get('orderedQty') > 0)) {
                        return '第 ' + (index + 1) + ' 行数量必须大于 0';
                    }
                    if (!(line.get('unitPrice') >= 0)) {
                        return '第 ' + (index + 1) + ' 行单价不能为负';
                    }
                    Ext.each(allocations, function (item) {
                        total += item.quantity;
                        seen[item.requestItemId] = true;
                    });
                    if (allocations.length) {
                        if (Object.keys(seen).length !== allocations.length) {
                            return '第 ' + (index + 1) + ' 行请购来源重复';
                        }
                        if (Math.abs(total - line.get('orderedQty')) > 0.0001) {
                            return '第 ' + (index + 1) + ' 行请购分配合计与数量不一致';
                        }
                    } else {
                        hasDirectLine = true;
                    }
                }
                if (hasDirectLine && !(basic.getValues().directPurchaseReason || '').trim()) {
                    return '无请购来源的订单行必须填写直采原因';
                }
                return null;
            }

            var win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑采购订单 · ' + record.get('documentNo') : '新增采购订单',
                width: 1080,
                height: 620,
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
                        orderedQty: line.get('orderedQty') || 0,
                        unitPrice: line.get('unitPrice') || 0,
                        taxRate: line.get('taxRate') || 0,
                        expectedDate: line.get('expectedDate') || null,
                        remark: (line.get('remark') || '').trim() || null,
                        quotationItemId: line.get('quotationItemId') || null,
                        requestAllocations: line.get('requestAllocations') || []
                    });
                });

                return {
                    id: loaded.id,
                    revision: loaded.revision,
                    projectId: values.projectId || null,
                    supplierId: values.supplierId,
                    currencyId: values.currencyId,
                    expectedDate: values.expectedDate || null,
                    directPurchaseReason: (values.directPurchaseReason || '').trim() || null,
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
                    url: 'admin/erp/purchase-orders/save',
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
                    url: 'admin/erp/purchase-orders/' + record.get('id'),
                    method: 'GET'
                }).then(function (detail) {
                    basic.setValues({
                        projectId: detail.projectId || '',
                        supplierId: detail.supplierId,
                        currencyId: detail.currencyId,
                        expectedDate: detail.expectedDate ? new Date(detail.expectedDate) : null,
                        directPurchaseReason: detail.directPurchaseReason || ''
                    });
                    loaded.revision = detail.revision;
                    Ext.each(detail.items || [], function (item) {
                        lineStore.add(Ext.create('Ext.data.Model', {
                            id: item.id,
                            materialId: item.materialId,
                            orderedQty: item.orderedQty,
                            unitPrice: item.unitPrice,
                            taxRate: item.taxRate,
                            expectedDate: item.expectedDate ? new Date(item.expectedDate) : null,
                            remark: item.remark,
                            quotationId: null,
                            quotationItemId: item.quotationItemId,
                            quotationNo: item.quotationItemId ? '已关联报价' : null,
                            requestAllocations: item.requestAllocations || []
                        }));
                    });
                    win.setLoading(false);
                }).catch(function (error) {
                    win.setLoading(false);
                    Ext.toast(error.title || '采购订单加载失败 (' + error.status + ')');
                });
            } else {
                basic.setValues({projectId: '', supplierId: '', currencyId: '',
                    expectedDate: null, directPurchaseReason: ''});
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
                text: '新增采购订单',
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