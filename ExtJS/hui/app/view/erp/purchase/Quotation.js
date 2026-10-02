/**
 * 供应商报价：上下主从——上方询价单（主表，服务端分页），下方是该询价单的报价单（从表）。
 * Core 没有"全量报价列表"端点，报价必须挂在询价单下（GET inquiries/{id}/quotations），所以做成主从。
 * 字段与 Core 的 ErpQuotationDetailDto / SaveErpQuotationInput 对齐；报价单列表 DTO 只回单号/状态/创建时间。
 */
Ext.define('Hui.view.erp.purchase.Quotation', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-purchase-quotation',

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
    layout: 'border',

    initComponent: function () {
        var me = this,
            projectCandidates = [],
            supplierCandidates = [],
            currencyMap = {},
            currencyCandidates = [],
            currentInquiry = null;

        var STATUS_TEXT = {
            DRAFT: '草稿',
            PUBLISHED: '已发布',
            SUBMITTED: '已提交'
        };

        function renderStatus(value) {
            return '<span class="hui-tag ' + (value === 'DRAFT' ? 'hui-tag-warn' : 'hui-tag-ok') + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        //#region 主表：询价单
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '询价单号',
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
                        {value: 'PUBLISHED', text: '已发布'}]
                },
                value: ''
            });

        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 20,
            fields: ['id', 'documentNo', 'status', 'projectId', 'createdAt', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/inquiries'),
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
                    Ext.apply(store.proxy.extraParams, {
                        keyword: (S_Keyword.getValue() || '').trim(),
                        status: S_Status.getValue() || ''
                    });
                },
                load: function (store, records, successful, operation) {
                    if (!successful) {
                        Ext.toast(Hui.util.Api.buildError(operation.getResponse()).title ||
                            '询价单加载失败');
                    }
                }
            }
        });

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            region: 'center',
            border: false,
            sortableColumns: false,
            margin: '0 0 6 0',
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                emptyText: '填写条件后点"查询"加载询价单，选中一行查看它的报价',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '询价单号',
                dataIndex: 'documentNo',
                width: 180
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '项目',
                dataIndex: 'projectId',
                width: 200,
                renderer: function (value) {
                    var project = value ? Ext.Array.findBy(projectCandidates, function (item) {
                        return item.value === value;
                    }) : null;

                    return project ? Ext.String.htmlEncode(project.text) : '—';
                }
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                flex: 1,
                renderer: fmtDateTime
            }],
            bbar: {xtype: 'hui-paging'},
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [S_Keyword, S_Status, Ext.create('Ext.button.Button', {
                    text: '查询',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: function () {
                        m_store.loadPage(1);
                    }
                }), Ext.create('Ext.button.Button', {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: function () {
                        S_Keyword.reset();
                        S_Status.setValue('');
                        m_store.loadPage(1);
                    }
                })]
            }],
            listeners: {
                selectionchange: function (grid, selected) {
                    pickInquiry(selected && selected[0]);
                }
            }
        });
        //#endregion

        //#region 从表：报价单
        var d_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 20,
            fields: ['id', 'documentNo', 'status', 'projectId', 'supplierName', 'createdAt', 'revision'],
            proxy: {
                type: 'ajax',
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
                load: function (store, records, successful, operation) {
                    if (!successful) {
                        Ext.toast(Hui.util.Api.buildError(operation.getResponse()).title ||
                            '报价单加载失败');
                    }
                }
            }
        });

        var d_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            region: 'south',
            border: false,
            split: true,
            height: 280,
            minHeight: 140,
            sortableColumns: false,
            title: '报价单',
            plugins: [{ptype: 'pLayout', layoutKey: 'd_grid'}],
            store: d_store,
            viewConfig: {
                emptyText: '先在上方选中一张询价单',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '报价单号',
                dataIndex: 'documentNo',
                width: 180
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '供应商',
                dataIndex: 'supplierName',
                width: 180,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                flex: 1,
                renderer: fmtDateTime
            }, {
                text: '操作', width: 140, menuDisabled: true,
                renderer: function (value, meta, record) {
                    if (record.get('status') !== 'DRAFT') {
                        return '—';
                    }
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="submit">提交</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'},
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: [{
                    xtype: 'button',
                    text: '新增报价',
                    iconCls: 'x-fa fa-plus',
                    ui: 'default-toolbar',
                    handler: function () {
                        addQuotation();
                    }
                }, {
                    xtype: 'button',
                    text: '重载',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: function () {
                        reloadQuotations();
                    }
                }]
            }]
        });
        //#endregion

        //#region 各种方法
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/projects?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/suppliers?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/currencies?enabled=true'})
            ]).then(function (results) {
                var projects = (results[0] && results[0].items) || [],
                    suppliers = (results[1] && results[1].items) || [],
                    currencies = results[2] || [];

                projectCandidates = [];
                Ext.each(projects, function (item) {
                    projectCandidates.push({value: item.id, text: item.name + '（' + item.projectNo + '）'});
                });

                supplierCandidates = [];
                Ext.each(suppliers, function (item) {
                    supplierCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                });

                currencyMap = {};
                currencyCandidates = [];
                Ext.each(currencies, function (item) {
                    currencyMap[item.id] = item.code;
                    currencyCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响报价弹窗的下拉，询价单浏览不受影响
            });
        }

        function pickInquiry(record) {
            currentInquiry = record || null;
            d_store.removeAll();
            if (!currentInquiry) {
                return;
            }
            reloadQuotations();
        }

        function reloadQuotations() {
            if (!currentInquiry) {
                Ext.toast('先在上方选中一张询价单');
                return;
            }
            d_store.proxy.url = Hui.util.Api.absUrl(
                'admin/erp/inquiries/' + currentInquiry.get('id') + '/quotations');
            d_store.loadPage(1);
        }

        // 报价明细按询价明细展开：报价只能覆盖询价里的物料，删行表示本次不报
        function buildItemRows(inquiryItems, quotationItems) {
            var rows = [];

            Ext.each(inquiryItems || [], function (inquiryItem) {
                var quoted = null;

                Ext.each(quotationItems || [], function (item) {
                    if (item.inquiryItemId === inquiryItem.id) {
                        quoted = item;
                        return false;
                    }
                });
                rows.push(Ext.create('Ext.data.Model', {
                    inquiryItemId: inquiryItem.id,
                    materialId: inquiryItem.materialId,
                    materialName: inquiryItem.materialName || '',
                    uomId: inquiryItem.uomId,
                    quantity: quoted ? quoted.quantity : inquiryItem.quantity,
                    unitPrice: quoted ? quoted.unitPrice : 0,
                    taxRate: quoted ? quoted.taxRate : 0,
                    deliveryDate: quoted && quoted.deliveryDate ? new Date(quoted.deliveryDate) : null,
                    remark: quoted ? quoted.remark : null
                }));
            });
            return rows;
        }

        function openQuotationEditor(record) {
            if (!currentInquiry) {
                Ext.toast('先在上方选中一张询价单');
                return;
            }

            var isEdit = !!record,
                loaded = {id: null},
                basic;

            var supplierCombo = Ext.create('Ext.form.field.ComboBox', {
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
                });

            var formPanel = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                layout: 'column',
                defaults: {labelWidth: 72, msgTarget: 'under'},
                items: [{
                    xtype: 'combobox',
                    columnWidth: 0.34,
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
                }, {
                    xtype: 'datefield',
                    columnWidth: 0.33,
                    name: 'validUntil',
                    fieldLabel: '有效期至',
                    format: 'Y-m-d',
                    submitFormat: 'Y-m-d'
                }]
            });

            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['inquiryItemId', 'materialId', 'materialName', 'uomId', 'quantity',
                    'unitPrice', 'taxRate', 'deliveryDate', 'remark']
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    emptyText: '该询价单没有可报价的明细',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '物料',
                    dataIndex: 'materialName',
                    width: 220,
                    renderer: function (value) {
                        return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">（物料）</span>';
                    }
                }, {
                    xtype: 'numbercolumn',
                    text: '数量',
                    dataIndex: 'quantity',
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
                    text: '交货日期',
                    dataIndex: 'deliveryDate',
                    width: 120,
                    editor: {xtype: 'datefield', format: 'Y-m-d', submitFormat: 'Y-m-d'},
                    renderer: function (value) {
                        var date = value ? new Date(value) : null;

                        return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d') : '—';
                    }
                }, {
                    text: '备注',
                    dataIndex: 'remark',
                    flex: 1,
                    editor: {xtype: 'textfield', maxLength: 500, selectOnFocus: true}
                }]
            });

            function removeLines() {
                var selected = lineGrid.getSelectionModel().getSelection();

                if (!selected.length) {
                    Ext.toast('先勾选要删除的明细行');
                    return;
                }
                lineStore.remove(selected);
            }

            var win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑报价单 · ' + record.get('documentNo') : '新增报价单',
                width: 1000,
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
            if (isEdit) {
                // Core 明确不接受改询价单或供应商，编辑时锁死供应商
                formPanel.down('[name=supplierId]').setReadOnly(true);
            }

            function buildPayload() {
                var values = basic.getValues(),
                    items = [];

                Ext.each(lineStore.getRange(), function (line) {
                    items.push({
                        inquiryItemId: line.get('inquiryItemId'),
                        quantity: line.get('quantity') || 0,
                        unitPrice: line.get('unitPrice') || 0,
                        taxRate: line.get('taxRate') || 0,
                        deliveryDate: line.get('deliveryDate') || null,
                        remark: (line.get('remark') || '').trim() || null
                    });
                });

                return {
                    id: loaded.id,
                    inquiryId: currentInquiry.get('id'),
                    supplierId: values.supplierId,
                    currencyId: values.currencyId,
                    validUntil: values.validUntil || null,
                    items: items
                };
            }

            function save(button) {
                if (!basic.isValid()) {
                    return;
                }
                if (!lineStore.getRange().length) {
                    Ext.toast('报价明细至少一行');
                    return;
                }
                button.setDisabled(true).setText('保存中...');

                Hui.util.Api.request({
                    url: 'admin/erp/quotations/save',
                    method: 'POST',
                    data: buildPayload()
                }).then(function () {
                    Ext.toast('保存成功');
                    win.close();
                    reloadQuotations();
                }).catch(function (error) {
                    button.setDisabled(false).setText('保存');
                    Ext.toast(error.title || '保存失败 (' + error.status + ')');
                });
            }

            win.setLoading(true);
            Promise.all([
                isEdit ? Hui.util.Api.request({
                    url: 'admin/erp/quotations/' + record.get('id'), method: 'GET'
                }) : Promise.resolve(null),
                Hui.util.Api.request({
                    url: 'admin/erp/inquiries/' + currentInquiry.get('id'), method: 'GET'
                })
            ]).then(function (results) {
                var quotation = results[0],
                    inquiry = results[1],
                    rows;

                rows = buildItemRows(inquiry && inquiry.items, quotation && quotation.items);
                Ext.each(rows, function (row) {
                    lineStore.add(row);
                });
                if (isEdit) {
                    loaded.id = record.get('id');
                    basic.setValues({
                        supplierId: quotation.supplierId,
                        currencyId: quotation.currencyId,
                        validUntil: quotation.validUntil ? new Date(quotation.validUntil) : null
                    });
                } else {
                    basic.setValues({supplierId: '', currencyId: '', validUntil: null});
                }
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '报价单加载失败 (' + error.status + ')');
            });

            win.show();
        }

        function Submit(record) {
            Ext.Msg.confirm('提交报价单',
                '确定提交「' + Ext.String.htmlEncode(record.get('documentNo')) + '」？提交后不可再改。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/erp/quotations/' + record.get('id') + '/submit',
                        method: 'POST'
                    }).then(function () {
                        Ext.toast('已提交');
                        reloadQuotations();
                    }).catch(function (error) {
                        Ext.toast(error.title || '提交失败 (' + error.status + ')');
                    });
                });
        }

        d_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openQuotationEditor(record);
            } else if (target.getAttribute('data-act') === 'submit') {
                Submit(record);
            }
        });
        //#endregion

        me.items = [m_grid, d_grid];

        me.callParent(arguments);

        me.on('afterRender', function () {
            loadSources();
        });
    }
});