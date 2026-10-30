/**
 * 供应商报价：上方询价单、下方报价版本，并提供比价定标和采购订单生成能力。
 * 报价必须挂在询价单下；报价版本、定标和下游采购订单均使用服务端真实状态。
 */
Ext.define('Hui.view.erp.purchase.Quotation', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-purchase-quotation',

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
    layout: 'border',

    initComponent: function () {
        var me = this,
            projectCandidates = [],
            currencyMap = {},
            currencyCandidates = [],
            currentInquiry = null,
            currentComparison = null,
            submittingId = null;

        var STATUS_TEXT = {
            DRAFT: '草稿',
            PUBLISHED: '已发布',
            SUBMITTED: '已提交',
            SUPERSEDED: '历史版本',
            PENDING_APPROVAL: '审批中',
            RETURNED: '已退回',
            REJECTED: '已驳回',
            OPEN: '已生效',
            TERMINATED: '已终止',
            CLOSED: '已关闭',
            CANCELED: '已取消'
        };

        function renderStatus(value) {
            var cls = value === 'DRAFT' ? 'hui-tag-warn' :
                (value === 'SUPERSEDED' || value === 'CLOSED' || value === 'CANCELED' ? 'hui-tag-off' : 'hui-tag-ok');

            return '<span class="hui-tag ' + cls + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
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
            pageSize: 100,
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
                        Ext.toast(Hui.util.Api.buildError(operation).title ||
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
                deferEmptyText: false,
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
            pageSize: 100,
            fields: ['id', 'documentNo', 'status', 'projectId', 'supplierName', 'versionNo', 'createdAt', 'revision'],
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
                        Ext.toast(Hui.util.Api.buildError(operation).title ||
                            '报价单加载失败');
                    }
                }
            }
        });

        var addQuotationBtn = Ext.create('Ext.button.Button', {
            text: '新增报价',
            iconCls: 'x-fa fa-plus',
            ui: 'default-toolbar',
            disabled: true,
            handler: function () {
                if (!currentInquiry) {
                    Ext.toast('先在上方选中一张询价单');
                    return;
                }
                if (currentInquiry.get('status') !== 'PUBLISHED') {
                    Ext.toast('询价单发布后才能录入报价');
                    return;
                }
                if (!currentComparison) {
                    Ext.toast('比价状态仍在加载，请稍后再试');
                    return;
                }
                if (currentComparison.awardStarted) {
                    Ext.toast('询价单已开始定标，不能再新增报价版本');
                    return;
                }
                openQuotationEditor(null);
            }
        });

        var d_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            title: '报价版本',
            plugins: [{ptype: 'pLayout', layoutKey: 'd_grid'}],
            store: d_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '先在上方选中一张询价单',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '报价单号',
                dataIndex: 'documentNo',
                width: 180
            }, {
                text: '版本',
                dataIndex: 'versionNo',
                width: 70,
                align: 'center',
                renderer: function (value) {
                    return value ? 'V' + value : '—';
                }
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
                text: '创建时间',
                dataIndex: 'createdAt',
                flex: 1,
                renderer: fmtDateTime
            }, {
                text: '操作', width: 140, menuDisabled: true,
                renderer: function (value, meta, record) {
                    if (record.get('status') !== 'DRAFT') {
                        return '<a class="hui-link" data-act="view">查看</a>';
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
                items: [addQuotationBtn, {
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

        var comparisonStore = Ext.create('Ext.data.JsonStore', {
                fields: ['inquiryItemId', 'lineNo', 'materialCode', 'materialName', 'quantity',
                    'requiredDate', 'awardedQty', 'quotes']
            }),
            comparisonInfo = Ext.create('Ext.Component', {
                cls: 'hui-page-desc',
                html: '选择询价单后加载当前有效报价'
            }),
            awardBtn = Ext.create('Ext.button.Button', {
                text: '定标',
                iconCls: 'x-fa fa-gavel',
                ui: 'default-toolbar',
                disabled: true,
                handler: function () {
                    openAwardWindow();
                }
            }),
            generatePoBtn = Ext.create('Ext.button.Button', {
                text: '生成采购订单',
                iconCls: 'x-fa fa-file-invoice',
                ui: 'default-toolbar',
                disabled: true,
                handler: function () {
                    generatePurchaseOrders();
                }
            }),
            generatedPoBtn = Ext.create('Ext.button.Button', {
                text: '查看采购订单',
                iconCls: 'x-fa fa-list',
                ui: 'default-toolbar',
                hidden: true,
                handler: function () {
                    showGeneratedOrders((currentComparison && currentComparison.generatedPurchaseOrders) || [],
                        '定标生成的采购订单');
                }
            }),
            submitGeneratedPoBtn = Ext.create('Ext.button.Button', {
                text: '批量提交审批',
                iconCls: 'x-fa fa-paper-plane',
                ui: 'default-toolbar',
                hidden: true,
                disabled: true,
                handler: function () {
                    submitGeneratedPurchaseOrders();
                }
            });

        var comparisonGrid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            title: '比价定标',
            border: false,
            sortableColumns: false,
            store: comparisonStore,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '先在上方选中一张询价单',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: buildComparisonColumns(null),
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: [comparisonInfo, '->', awardBtn, generatePoBtn, generatedPoBtn, submitGeneratedPoBtn, {
                    xtype: 'button',
                    text: '刷新比价',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: function () {
                        loadComparison();
                    }
                }]
            }]
        });

        var lowerTabs = Ext.create('Ext.tab.Panel', {
            region: 'south',
            split: true,
            height: 330,
            minHeight: 180,
            border: false,
            deferredRender: false,
            items: [d_grid, comparisonGrid]
        });
        //#endregion

        //#region 各种方法
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/projects?enabled=true&pageIndex=1&pageSize=500'}),
                Hui.util.Api.request({url: 'admin/erp/currencies?enabled=true'})
            ]).then(function (results) {
                var projects = (results[0] && results[0].items) || [],
                    currencies = results[1] || [];

                projectCandidates = [];
                Ext.each(projects, function (item) {
                    projectCandidates.push({value: item.id, text: item.name + '（' + item.projectNo + '）'});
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

        function findSupplierQuote(record, supplierId) {
            var found = null;

            Ext.each(record.get('quotes') || [], function (quote) {
                if (quote.supplierId === supplierId) {
                    found = quote;
                    return false;
                }
            });
            return found;
        }

        function buildComparisonColumns(comparison) {
            var columns = [{
                text: '行号',
                dataIndex: 'lineNo',
                width: 55,
                align: 'center',
                locked: true
            }, {
                text: '物料',
                dataIndex: 'materialName',
                width: 220,
                locked: true,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    var code = record.get('materialCode');

                    return Ext.String.htmlEncode((value || '—') + (code ? '（' + code + '）' : ''));
                })
            }, {
                xtype: 'numbercolumn',
                text: '询价数量',
                dataIndex: 'quantity',
                width: 95,
                format: '0.0000',
                align: 'right',
                locked: true
            }, {
                xtype: 'numbercolumn',
                text: '已定标',
                dataIndex: 'awardedQty',
                width: 95,
                format: '0.0000',
                align: 'right',
                locked: true
            }];

            Ext.each((comparison && comparison.suppliers) || [], function (supplier) {
                columns.push({
                    text: Ext.String.htmlEncode(supplier.supplierName + '（' + supplier.supplierCode + '）'),
                    columns: [{
                        text: '报价',
                        width: 125,
                        renderer: function (value, meta, record) {
                            var quote = findSupplierQuote(record, supplier.supplierId),
                                text;

                            if (!quote) {
                                return '<span class="hui-cell-sub">未报价</span>';
                            }
                            text = (quote.currencyCode || '') + ' ' + Ext.util.Format.number(quote.unitPrice, '0,000.0000');
                            if (quote.awardedQty > 0) {
                                text += '<br><span class="hui-tag hui-tag-ok">中标 ' +
                                    Ext.util.Format.number(quote.awardedQty, '0.0000') + '</span>';
                            }
                            return text;
                        }
                    }, {
                        text: '报价数量',
                        width: 95,
                        align: 'right',
                        renderer: function (value, meta, record) {
                            var quote = findSupplierQuote(record, supplier.supplierId);

                            return quote ? Ext.util.Format.number(quote.quantity, '0.0000') : '—';
                        }
                    }, {
                        text: '交期',
                        width: 105,
                        renderer: function (value, meta, record) {
                            var quote = findSupplierQuote(record, supplier.supplierId),
                                date = quote && quote.deliveryDate ? new Date(quote.deliveryDate) : null;

                        return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d') : '—';
                        }
                    }]
                });
            });
            return columns;
        }

        function loadComparison() {
            var inquiryId;

            currentComparison = null;
            awardBtn.setDisabled(true);
            generatePoBtn.setHidden(false).setDisabled(true);
            generatedPoBtn.setHidden(true);
            submitGeneratedPoBtn.setHidden(true).setDisabled(true);
            addQuotationBtn.setDisabled(true);
            comparisonStore.removeAll();
            if (!currentInquiry) {
                comparisonInfo.setHtml('选择询价单后加载当前有效报价');
                comparisonGrid.reconfigure(comparisonStore, buildComparisonColumns(null));
                return;
            }

            inquiryId = currentInquiry.get('id');
            comparisonGrid.setLoading(true);
            Hui.util.Api.request({
                url: 'admin/erp/inquiries/' + inquiryId + '/comparison',
                method: 'GET'
            }).then(function (comparison) {
                var canAward,
                    canGenerateOrders,
                    canSubmitGeneratedOrders,
                    generatedOrders;

                if (!currentInquiry || currentInquiry.get('id') !== inquiryId) {
                    return;
                }
                currentComparison = comparison;
                currentInquiry.set('revision', comparison.revision);
                comparisonStore.loadData(comparison.items || []);
                comparisonGrid.reconfigure(comparisonStore, buildComparisonColumns(comparison));
                canAward = Ext.Array.contains(comparison.allowedActions || [], 'award');
                canGenerateOrders = Ext.Array.contains(comparison.allowedActions || [], 'generatePurchaseOrders');
                canSubmitGeneratedOrders = Ext.Array.contains(comparison.allowedActions || [], 'submitGeneratedPurchaseOrders');
                generatedOrders = comparison.generatedPurchaseOrders || [];
                awardBtn.setDisabled(!canAward);
                generatePoBtn.setHidden(generatedOrders.length > 0).setDisabled(!canGenerateOrders);
                generatedPoBtn.setHidden(!generatedOrders.length).setDisabled(!generatedOrders.length);
                submitGeneratedPoBtn.setHidden(!generatedOrders.length).setDisabled(!canSubmitGeneratedOrders);
                addQuotationBtn.setDisabled(currentInquiry.get('status') !== 'PUBLISHED' || comparison.awardStarted);
                comparisonInfo.setHtml('定标状态：' + ({
                    NONE: '未定标',
                    PARTIAL: '部分定标',
                    COMPLETE: '已全部定标'
                }[comparison.awardStatus] || comparison.awardStatus || '—') +
                    (comparison.awardLocked ? ' · 已有下游采购订单，定标已锁定' :
                        (comparison.awardStarted ? ' · 已冻结新报价版本' : '')) +
                    buildGeneratedOrderSummary(generatedOrders));
                comparisonGrid.setLoading(false);
            }).catch(function (error) {
                if (!currentInquiry || currentInquiry.get('id') !== inquiryId) {
                    return;
                }
                comparisonGrid.setLoading(false);
                comparisonInfo.setHtml('比价结果加载失败');
                Ext.toast(error.title || '比价结果加载失败 (' + error.status + ')');
            });
        }

        function buildGeneratedOrderSummary(orders) {
            var draft = 0,
                approval = 0,
                effective = 0;

            if (!orders || !orders.length) {
                return '';
            }
            Ext.each(orders, function (order) {
                if (order.status === 'DRAFT' || order.status === 'RETURNED') {
                    draft++;
                } else if (order.status === 'PENDING_APPROVAL') {
                    approval++;
                } else if (order.status === 'OPEN') {
                    effective++;
                }
            });
            return ' · 已生成 ' + orders.length + ' 张采购订单' +
                (draft ? '，草稿 ' + draft : '') +
                (approval ? '，审批中 ' + approval : '') +
                (effective ? '，已生效 ' + effective : '');
        }

        function showGeneratedOrders(orders, title) {
            var store = Ext.create('Ext.data.JsonStore', {
                    fields: ['id', 'orderNo', 'supplierName', 'currencyCode', 'status', 'revision', 'itemCount', 'totalAmount'],
                    data: orders || []
                }),
                grid = Ext.create('Ext.grid.Panel', {
                    cls: 'hui-erp-grid',
                    border: false,
                    store: store,
                    viewConfig: {
                        deferEmptyText: false,
                        emptyText: '没有生成采购订单',
                        stripeRows: true,
                        enableTextSelection: true
                    },
                    columns: [{
                        text: '采购订单号',
                        dataIndex: 'orderNo',
                        width: 180
                    }, {
                        text: '供应商',
                        dataIndex: 'supplierName',
                        flex: 1,
                        minWidth: 170,
                        renderer: Hui.util.GridCrud.qtip
                    }, {
                        text: '币种',
                        dataIndex: 'currencyCode',
                        width: 70,
                        align: 'center'
                    }, {
                        text: '状态',
                        dataIndex: 'status',
                        width: 90,
                        renderer: renderStatus
                    }, {
                        text: '行数',
                        dataIndex: 'itemCount',
                        width: 65,
                        align: 'right'
                    }, {
                        xtype: 'numbercolumn',
                        text: '未税金额',
                        dataIndex: 'totalAmount',
                        width: 125,
                        align: 'right',
                        format: '0,000.0000'
                    }]
                }),
                win = Ext.create('Ext.window.Window', {
                    title: title || '采购订单',
                    width: 800,
                    height: 400,
                    modal: true,
                    constrain: true,
                    layout: 'fit',
                    items: [grid],
                    buttons: [{
                        text: '关闭',
                        handler: function () {
                            win.close();
                        }
                    }]
                });

            win.show();
        }

        function submitGeneratedPurchaseOrders() {
            if (!currentInquiry || !currentComparison) {
                Ext.toast('先选择询价单并加载比价结果');
                return;
            }
            if (!Ext.Array.contains(currentComparison.allowedActions || [], 'submitGeneratedPurchaseOrders')) {
                Ext.toast('当前没有可批量提交的采购订单草稿');
                return;
            }

            Ext.Msg.confirm('批量提交采购订单',
                '将提交本次定标生成且尚未修改的采购订单草稿。已修改或已提交的订单会跳过，是否继续？',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    submitGeneratedPoBtn.setDisabled(true).setText('提交中...');
                    Hui.util.Api.request({
                        url: 'admin/erp/inquiries/' + currentInquiry.get('id') + '/generated-purchase-orders/submit',
                        method: 'POST',
                        data: {
                            commandId: newGuid(),
                            expectedRevision: currentComparison.revision
                        }
                    }).then(function (result) {
                        var rows = (result && result.orders) || [],
                            store = Ext.create('Ext.data.JsonStore', {
                                fields: ['id', 'orderNo', 'status', 'result', 'message', 'workflowInstanceNo'],
                                data: rows
                            }),
                            grid = Ext.create('Ext.grid.Panel', {
                                cls: 'hui-erp-grid',
                                border: false,
                                store: store,
                                viewConfig: {
                                    deferEmptyText: false,
                                    emptyText: '没有可提交的采购订单',
                                    stripeRows: true,
                                    enableTextSelection: true
                                },
                                columns: [{
                                    text: '采购订单号',
                                    dataIndex: 'orderNo',
                                    width: 180
                                }, {
                                    text: '结果',
                                    dataIndex: 'result',
                                    width: 90,
                                    renderer: function (value) {
                                        return ({SUBMITTED: '已提交', SKIPPED: '已跳过', FAILED: '失败'}[value]) || value || '—';
                                    }
                                }, {
                                    text: '流程实例',
                                    dataIndex: 'workflowInstanceNo',
                                    width: 170,
                                    renderer: function (value) {
                                        return value ? Ext.String.htmlEncode(value) : '—';
                                    }
                                }, {
                                    text: '说明',
                                    dataIndex: 'message',
                                    flex: 1,
                                    minWidth: 240,
                                    renderer: Hui.util.GridCrud.qtipOf(function (value) {
                                        return value ? Ext.String.htmlEncode(value) : '—';
                                    })
                                }]
                            }),
                            win = Ext.create('Ext.window.Window', {
                                title: '批量提交结果 · 成功 ' + (result.submittedCount || 0) +
                                    ' / 跳过 ' + (result.skippedCount || 0) + ' / 失败 ' + (result.failedCount || 0),
                                width: 820,
                                height: 420,
                                modal: true,
                                constrain: true,
                                layout: 'fit',
                                items: [grid],
                                buttons: [{
                                    text: '关闭',
                                    handler: function () {
                                        win.close();
                                    }
                                }]
                            });

                        Ext.toast('采购订单提交完成：成功 ' + (result.submittedCount || 0) +
                            '，跳过 ' + (result.skippedCount || 0) + '，失败 ' + (result.failedCount || 0));
                        submitGeneratedPoBtn.setText('批量提交审批');
                        win.show();
                        loadComparison();
                    }).catch(function (error) {
                        submitGeneratedPoBtn.setText('批量提交审批').setDisabled(false);
                        Ext.toast(error.title || '批量提交采购订单失败 (' + error.status + ')');
                    });
                });
        }

        function generatePurchaseOrders() {
            if (!currentInquiry || !currentComparison) {
                Ext.toast('先选择询价单并加载比价结果');
                return;
            }
            if (!Ext.Array.contains(currentComparison.allowedActions || [], 'generatePurchaseOrders')) {
                Ext.toast(currentComparison.awardStatus !== 'COMPLETE'
                    ? '询价单需要全部定标后才能生成采购订单'
                    : '当前定标结果已生成下游采购订单');
                return;
            }

            Ext.Msg.confirm('生成采购订单',
                '将按中标供应商和币种拆分生成采购订单草稿。生成后定标结果将锁定，是否继续？',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    generatePoBtn.setDisabled(true).setText('生成中...');
                    Hui.util.Api.request({
                        url: 'admin/erp/inquiries/' + currentInquiry.get('id') + '/generate-purchase-orders',
                        method: 'POST',
                        data: {
                            commandId: newGuid(),
                            expectedRevision: currentComparison.revision
                        }
                    }).then(function (result) {
                        var orders = (result && result.orders) || [];

                        Ext.toast(result && result.replayed ? '采购订单已生成，无需重复创建' :
                            '已生成 ' + orders.length + ' 张采购订单草稿');
                        generatePoBtn.setText('生成采购订单');
                        showGeneratedOrders(orders,
                            (result && result.replayed ? '采购订单已存在' : '采购订单已生成') + ' · ' +
                                (currentComparison.inquiryNo || ''));
                        loadComparison();
                    }).catch(function (error) {
                        generatePoBtn.setText('生成采购订单').setDisabled(false);
                        Ext.toast(error.title || '采购订单生成失败 (' + error.status + ')');
                    });
                });
        }

        function openAwardWindow() {
            if (!currentInquiry || !currentComparison) {
                Ext.toast('先选择询价单并加载比价结果');
                return;
            }
            if (!Ext.Array.contains(currentComparison.allowedActions || [], 'award')) {
                Ext.toast(currentComparison.awardLocked ? '已有下游采购订单，定标结果已锁定' : '当前询价单不能定标');
                return;
            }

            var awardStore = Ext.create('Ext.data.JsonStore', {
                fields: ['inquiryItemId', 'lineNo', 'lineQuantity', 'materialName', 'supplierName',
                    'quotationItemId', 'currencyCode', 'quoteQty', 'unitPrice', 'deliveryDate', 'awardedQty']
            });

            Ext.each(currentComparison.items || [], function (item) {
                Ext.each(item.quotes || [], function (quote) {
                    awardStore.add({
                        inquiryItemId: item.inquiryItemId,
                        lineNo: item.lineNo,
                        lineQuantity: item.quantity,
                        materialName: item.materialName + (item.materialCode ? '（' + item.materialCode + '）' : ''),
                        supplierName: quote.supplierName,
                        quotationItemId: quote.quotationItemId,
                        currencyCode: quote.currencyCode,
                        quoteQty: quote.quantity,
                        unitPrice: quote.unitPrice,
                        deliveryDate: quote.deliveryDate,
                        awardedQty: quote.awardedQty || 0
                    });
                });
            });

            var grid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                store: awardStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '该询价单没有可报价的明细',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '询价行',
                    dataIndex: 'lineNo',
                    width: 70,
                    align: 'center'
                }, {
                    text: '物料',
                    dataIndex: 'materialName',
                    width: 220,
                    renderer: Hui.util.GridCrud.qtip
                }, {
                    text: '供应商',
                    dataIndex: 'supplierName',
                    width: 170,
                    renderer: Hui.util.GridCrud.qtip
                }, {
                    text: '报价',
                    width: 125,
                    renderer: function (value, meta, record) {
                        return Ext.String.htmlEncode((record.get('currencyCode') || '') + ' ') +
                            Ext.util.Format.number(record.get('unitPrice'), '0,000.0000');
                    }
                }, {
                    xtype: 'numbercolumn',
                    text: '报价数量',
                    dataIndex: 'quoteQty',
                    width: 100,
                    format: '0.0000'
                }, {
                    text: '交期',
                    dataIndex: 'deliveryDate',
                    width: 110,
                    renderer: function (value) {
                        var date = value ? new Date(value) : null;

                        return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d') : '—';
                    }
                }, {
                    xtype: 'numbercolumn',
                    text: '中标数量',
                    dataIndex: 'awardedQty',
                    width: 120,
                    format: '0.0000',
                    editor: {
                        xtype: 'numberfield',
                        minValue: 0,
                        decimalPrecision: 4,
                        allowBlank: false
                    }
                }]
            });

            function buildAwards() {
                var totals = {},
                    lineQuantity = {},
                    items = [],
                    error = null;

                Ext.each(awardStore.getRange(), function (record) {
                    var qty = Number(record.get('awardedQty')) || 0,
                        itemId = record.get('inquiryItemId');

                    lineQuantity[itemId] = Number(record.get('lineQuantity')) || 0;
                    if (qty < 0 || qty > Number(record.get('quoteQty'))) {
                        error = '询价第 ' + record.get('lineNo') + ' 行中标数量不能超过该供应商报价数量';
                        return false;
                    }
                    if (qty > 0) {
                        totals[itemId] = (totals[itemId] || 0) + qty;
                        items.push({
                            inquiryItemId: itemId,
                            quotationItemId: record.get('quotationItemId'),
                            awardedQty: qty
                        });
                    }
                });
                if (error) {
                    return {error: error};
                }
                Ext.Object.each(totals, function (itemId, total) {
                    if (total - lineQuantity[itemId] > 0.0001) {
                        error = '同一询价行的中标数量合计不能超过询价数量';
                        return false;
                    }
                });
                return {error: error, items: items};
            }

            var win = Ext.create('Ext.window.Window', {
                title: '定标 · ' + currentComparison.inquiryNo,
                width: 980,
                height: 560,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [grid],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存定标',
                    handler: function (button) {
                        var result = buildAwards();

                        if (result.error) {
                            Ext.toast(result.error);
                            return;
                        }
                        if (!result.items.length && !currentComparison.awardStarted) {
                            Ext.toast('至少填写一条中标数量');
                            return;
                        }
                        button.setDisabled(true).setText('保存中...');
                        Hui.util.Api.request({
                            url: 'admin/erp/inquiries/' + currentInquiry.get('id') + '/awards',
                            method: 'POST',
                            data: {
                                commandId: newGuid(),
                                expectedRevision: currentComparison.revision,
                                items: result.items
                            }
                        }).then(function (revision) {
                            currentInquiry.set('revision', revision);
                            Ext.toast(result.items.length ? '定标结果已保存' : '定标结果已清空');
                            win.close();
                            loadComparison();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('保存定标');
                            Ext.toast(error.title || '定标保存失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function pickInquiry(record) {
            currentInquiry = record || null;
            currentComparison = null;
            d_store.removeAll();
            if (!currentInquiry) {
                loadComparison();
                return;
            }
            reloadQuotations();
            loadComparison();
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
                    materialName: inquiryItem.materialName ? inquiryItem.materialName +
                        (inquiryItem.materialCode ? '（' + inquiryItem.materialCode + '）' : '') : '',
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
                isReadOnly = isEdit && record.get('status') !== 'DRAFT',
                loaded = {id: null, revision: null},
                basic;

            var supplierCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: []}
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
                plugins: isReadOnly ? [] : [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '该询价单没有可报价的明细',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '物料',
                    dataIndex: 'materialName',
                    width: 220,
                    renderer: Hui.util.GridCrud.qtipOf(function (value) {
                        return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">（物料）</span>';
                    })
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
                    renderer: Hui.util.GridCrud.qtip,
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
                title: isReadOnly ? '报价单 · ' + record.get('documentNo') +
                    (record.get('versionNo') ? ' · V' + record.get('versionNo') : '') :
                    (isEdit ? '编辑报价单 · ' + record.get('documentNo') : '新增报价单'),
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
                        hidden: isReadOnly,
                        items: [{
                            xtype: 'button',
                            text: '删明细',
                            iconCls: 'x-fa fa-trash',
                            ui: 'default-toolbar',
                            handler: removeLines
                        }]
                    }]
                }],
                buttons: isReadOnly ? [{
                    text: '关闭',
                    handler: function () {
                        win.close();
                    }
                }] : [{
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
            if (isReadOnly) {
                formPanel.down('[name=currencyId]').setReadOnly(true);
                formPanel.down('[name=validUntil]').setReadOnly(true);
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
                    revision: loaded.revision,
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
                supplierCombo.getStore().removeAll();
                Ext.each((inquiry && inquiry.suppliers) || [], function (supplier) {
                    if (supplier.responseStatus !== 'DECLINED' && supplier.responseStatus !== 'CLOSED') {
                        supplierCombo.getStore().add({
                            value: supplier.supplierId,
                            text: supplier.supplierName + '（' + supplier.supplierCode + '）'
                        });
                    }
                });
                Ext.each(rows, function (row) {
                    lineStore.add(row);
                });
                if (isEdit) {
                    loaded.id = record.get('id');
                    loaded.revision = quotation.revision;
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
                    if (submittingId === record.get('id')) {
                        return;
                    }
                    submittingId = record.get('id');
                    Hui.util.Api.request({
                        url: 'admin/erp/quotations/' + record.get('id') + '/submit',
                        method: 'POST',
                        data: {revision: record.get('revision')}
                    }).then(function () {
                        Ext.toast('已提交');
                        reloadQuotations();
                        loadComparison();
                    }).catch(function (error) {
                        Ext.toast(error.title || '提交失败 (' + error.status + ')');
                    }).finally(function () {
                        submittingId = null;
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
            } else if (target.getAttribute('data-act') === 'view') {
                openQuotationEditor(record);
            }
        });
        //#endregion

        me.items = [m_grid, lowerTabs];

        me.callParent(arguments);

        me.on('afterRender', function () {
            loadSources();
        });
    }
});
