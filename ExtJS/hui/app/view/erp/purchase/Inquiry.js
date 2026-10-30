/**
 * 询价单：主表服务端分页，弹窗维护单据头、明细和请购来源分配。
 * 草稿阶段可维护邀请供应商；保存、供应商变更和发布均携带 Revision。
 * 来源分配只使用服务端返回的可分配请购候选。
 */
Ext.define('Hui.view.erp.purchase.Inquiry', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-purchase-inquiry',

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
            materialMap = {},
            publishingId = null;

        var STATUS_TEXT = {
            DRAFT: '草稿',
            PUBLISHED: '已发布'
        };

        function renderStatus(value) {
            return '<span class="hui-tag ' + (value === 'DRAFT' ? 'hui-tag-warn' : 'hui-tag-ok') + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function fmtDate(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d') : '—';
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '询价单号 / 标题',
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
                text: '询价单号',
                dataIndex: 'documentNo',
                width: 170
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '项目',
                dataIndex: 'projectId',
                width: 180,
                renderer: function (value) {
                    var project = value ? Ext.Array.findBy(projectCandidates, function (item) {
                        return item.value === value;
                    }) : null;

                    return project ? Ext.String.htmlEncode(project.text) : '—';
                }
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: function (value) {
                    var date = value ? new Date(value) : null;

                    return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
                }
            }, {
                text: '操作', width: 210, menuDisabled: true,
                renderer: function (value, meta, record) {
                    if (record.get('status') !== 'DRAFT') {
                        return '—';
                    }
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="suppliers">供应商</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="publish">发布</a>';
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
            return Hui.util.Api.request({
                url: 'admin/erp/projects?enabled=true&pageIndex=1&pageSize=500'
            }).then(function (page) {
                var projects = (page && page.items) || [];

                projectCandidates = [];
                Ext.each(projects, function (item) {
                    projectCandidates.push({value: item.id, text: item.name + '（' + item.projectNo + '）'});
                });
                m_grid.getView().refresh();
            }, function () {
                // 项目候选拉不到不影响主表浏览。
            });
        }

        function createMaterialOptionStore() {
            return Ext.create('Ext.data.JsonStore', {
                pageSize: 20,
                fields: ['id', 'code', 'name'],
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl('admin/erp/materials/options'),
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
                }
            });
        }

        function createSupplierOptionStore() {
            return Ext.create('Ext.data.JsonStore', {
                pageSize: 20,
                fields: ['id', 'code', 'name'],
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl('admin/erp/suppliers/options'),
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
                }
            });
        }

        function manageSuppliers(record) {
            var revision = record.get('revision'),
                optionStore = createSupplierOptionStore(),
                selectedStore = Ext.create('Ext.data.JsonStore', {
                    fields: ['supplierId', 'supplierCode', 'supplierName', 'responseStatus']
                });

            var supplierCombo = Ext.create('Ext.form.field.ComboBox', {
                width: 360,
                emptyText: '输入供应商名称或编码搜索',
                store: optionStore,
                displayField: 'name',
                valueField: 'id',
                queryMode: 'remote',
                queryParam: 'keyword',
                minChars: 0,
                queryDelay: 250,
                forceSelection: true,
                typeAhead: false,
                listConfig: {
                    getInnerTpl: function () {
                        return '<div>{name}<span class="hui-cell-sub">　{code}</span></div>';
                    }
                }
            });

            var supplierGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                store: selectedStore,
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '尚未选择邀请供应商',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '供应商编码',
                    dataIndex: 'supplierCode',
                    width: 150
                }, {
                    text: '供应商名称',
                    dataIndex: 'supplierName',
                    flex: 1,
                    renderer: Hui.util.GridCrud.qtip
                }, {
                    text: '响应状态',
                    dataIndex: 'responseStatus',
                    width: 100,
                    renderer: function (value) {
                        var text = {
                            INVITED: '待响应',
                            RESPONDED: '已报价',
                            DECLINED: '已拒绝',
                            CLOSED: '已关闭'
                        }[value];

                        return Ext.String.htmlEncode(text || value || '草稿');
                    }
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '邀请供应商 · ' + record.get('documentNo'),
                width: 760,
                height: 460,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [{
                    xtype: 'panel',
                    border: false,
                    layout: 'fit',
                    items: [supplierGrid],
                    dockedItems: [{
                        xtype: 'toolbar',
                        dock: 'top',
                        ui: 'transparent',
                        cls: 'hui-action-toolbar',
                        padding: '6',
                        items: [supplierCombo, {
                            xtype: 'button',
                            text: '添加',
                            iconCls: 'x-fa fa-plus',
                            ui: 'default-toolbar',
                            handler: function () {
                                var selected = supplierCombo.findRecordByValue(supplierCombo.getValue());

                                if (!selected) {
                                    Ext.toast('请先搜索并选择供应商');
                                    return;
                                }
                                if (selectedStore.findExact('supplierId', selected.get('id')) >= 0) {
                                    Ext.toast('该供应商已经在邀请名单中');
                                    return;
                                }
                                selectedStore.add({
                                    supplierId: selected.get('id'),
                                    supplierCode: selected.get('code'),
                                    supplierName: selected.get('name'),
                                    responseStatus: null
                                });
                                supplierCombo.clearValue();
                            }
                        }, {
                            xtype: 'button',
                            text: '移除',
                            iconCls: 'x-fa fa-trash',
                            ui: 'default-toolbar',
                            handler: function () {
                                var selected = supplierGrid.getSelectionModel().getSelection();

                                if (!selected.length) {
                                    Ext.toast('先选择要移除的供应商');
                                    return;
                                }
                                selectedStore.remove(selected);
                            }
                        }]
                    }]
                }],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存邀请名单',
                    handler: function (button) {
                        var supplierIds = [];

                        Ext.each(selectedStore.getRange(), function (item) {
                            supplierIds.push(item.get('supplierId'));
                        });
                        button.setDisabled(true).setText('保存中...');
                        Hui.util.Api.request({
                            url: 'admin/erp/inquiries/' + record.get('id') + '/suppliers',
                            method: 'POST',
                            data: {
                                revision: revision,
                                supplierIds: supplierIds
                            }
                        }).then(function () {
                            Ext.toast('邀请供应商已保存');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('保存邀请名单');
                            Ext.toast(error.title || '供应商保存失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.setLoading(true);
            Hui.util.Api.request({
                url: 'admin/erp/inquiries/' + record.get('id'),
                method: 'GET'
            }).then(function (detail) {
                revision = detail.revision;
                Ext.each(detail.suppliers || [], function (supplier) {
                    selectedStore.add(supplier);
                });
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '询价供应商加载失败 (' + error.status + ')');
            });
            win.show();
        }

        // 来源分配：按明细行物料向 Core 要"已批准请购的可用行"，把本次分配数量写回 record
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
                html: '本次分配合计必须等于该行数量 ' + Ext.util.Format.number(lineRecord.get('quantity'), '0.0000') +
                    '；不分配则该行不关联请购来源。'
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
                        if (allocations.length && Math.abs(total - lineRecord.get('quantity')) > 0.0001) {
                            Ext.toast('分配合计 ' + Ext.util.Format.number(total, '0.0000') + ' 与该行数量不一致');
                            return;
                        }
                        lineRecord.set('requestAllocations', allocations);
                        win.close();
                        onDone();
                    }
                }]
            });

            // 先把已有分配套回候选行，再让用户改
            var existing = lineRecord.get('requestAllocations') || [];

            win.setLoading(true);
            Hui.util.Api.request({
                url: 'admin/erp/purchase-requests/source-candidates?materialId=' + materialId +
                    '&pageIndex=1&pageSize=200',
                method: 'GET'
            }).then(function (page) {
                var used = {};

                Ext.each(existing, function (item) {
                    used[item.requestItemId] = item.quantity;
                });
                Ext.each((page && page.items) || [], function (candidate) {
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
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '来源候选加载失败 (' + error.status + ')');
            });

            win.show();
        }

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
                materialCombo = Ext.create('Ext.form.field.ComboBox', {
                    editable: true,
                    queryMode: 'remote',
                    queryParam: 'keyword',
                    minChars: 0,
                    queryDelay: 250,
                    forceSelection: true,
                    typeAhead: false,
                    displayField: 'name',
                    valueField: 'id',
                    store: createMaterialOptionStore(),
                    listConfig: {
                        getInnerTpl: function () {
                            return '<div>{name}<span class="hui-cell-sub">　{code}</span></div>';
                        }
                    },
                    listeners: {
                        select: function (combo, selected) {
                            var item = Ext.isArray(selected) ? selected[0] : selected;

                            if (item) {
                                materialMap[item.get('id')] = item.get('name') + '（' + item.get('code') + '）';
                            }
                        }
                    }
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
                        name: 'projectId',
                        fieldLabel: '项目',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        store: projectCombo.getStore()
                    }, {
                        xtype: 'datefield',
                        columnWidth: 0.5,
                        name: 'quoteDeadlineAt',
                        fieldLabel: '报价截止',
                        format: 'Y-m-d',
                        submitFormat: 'Y-m-d'
                    }]
                }, {
                    xtype: 'textfield',
                    name: 'title',
                    fieldLabel: '询价标题',
                    labelWidth: 72,
                    anchor: '100%',
                    allowBlank: false,
                    blankText: '请填写询价标题',
                    maxLength: 200
                }]
            });

            var lineStore = Ext.create('Ext.data.JsonStore', {
                fields: ['id', 'materialId', 'quantity', 'requiredDate', 'remark', 'requestAllocations']
            });

            var lineGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: lineStore,
                plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '点“加一行”添加询价明细',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '物料',
                    dataIndex: 'materialId',
                    width: 220,
                    editor: materialCombo,
                    renderer: function (value) {
                        return materialMap[value]
                            ? Ext.String.htmlEncode(materialMap[value]) : '<span class="hui-cell-sub">（未选）</span>';
                    }
                }, {
                    xtype: 'numbercolumn',
                    text: '数量',
                    dataIndex: 'quantity',
                    width: 100,
                    format: '0.0000',
                    editor: {xtype: 'numberfield', minValue: 0.0001, decimalPrecision: 4, allowBlank: false}
                }, {
                    text: '需求日期',
                    dataIndex: 'requiredDate',
                    width: 120,
                    editor: {xtype: 'datefield', format: 'Y-m-d', submitFormat: 'Y-m-d'},
                    renderer: function (value) {
                        return fmtDate(value);
                    }
                }, {
                    text: '请购来源',
                    dataIndex: 'requestAllocations',
                    width: 110,
                    menuDisabled: true,
                    renderer: function (value, meta, record) {
                        var count = (value && value.length) || 0;

                        return '<a class="hui-link" data-act="alloc">' +
                            (count ? count + ' 项' : '分配') + '</a>';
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
                    quantity: 1,
                    requiredDate: new Date(),
                    remark: null,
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

            lineGrid.on('cellclick', function (grid, cell, colIdx, lineRecord, tr, rowIndex, event) {
                var target = event.getTarget('[data-act]', 10);

                if (target && target.getAttribute('data-act') === 'alloc') {
                    openAllocator(lineRecord, function () {
                        lineGrid.getView().refresh();
                    });
                }
            });

            function validateLines() {
                var lines = lineStore.getRange();

                if (!lines.length) {
                    return '询价明细至少一行';
                }
                for (var index = 0; index < lines.length; index++) {
                    var line = lines[index],
                        allocations = line.get('requestAllocations') || [],
                        total = 0;

                    if (!line.get('materialId')) {
                        return '第' + (index + 1) + ' 行未选择物料';
                    }
                    if (!(line.get('quantity') > 0)) {
                        return '第' + (index + 1) + ' 行数量必须大于 0';
                    }
                    Ext.each(allocations, function (item) {
                        total += item.quantity;
                    });
                    if (allocations.length && Math.abs(total - line.get('quantity')) > 0.0001) {
                        return '第' + (index + 1) + ' 行来源分配合计与数量不一致';
                    }
                }
                return null;
            }

            var win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑询价单 · ' + record.get('documentNo') : '新增询价单',
                width: 1000,
                height: 580,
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
                        quantity: line.get('quantity') || 0,
                        requiredDate: line.get('requiredDate') || null,
                        remark: (line.get('remark') || '').trim() || null,
                        requestAllocations: line.get('requestAllocations') || []
                    });
                });

                return {
                    id: loaded.id,
                    revision: loaded.revision,
                    projectId: values.projectId || null,
                    title: (values.title || '').trim(),
                    quoteDeadlineAt: values.quoteDeadlineAt || null,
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
                    url: 'admin/erp/inquiries/save',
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
                win.setLoading(true);
                Hui.util.Api.request({
                    url: 'admin/erp/inquiries/' + record.get('id'),
                    method: 'GET'
                }).then(function (detail) {
                    loaded.revision = detail.revision;
                    basic.setValues({
                        projectId: detail.projectId || '',
                        title: detail.title,
                        quoteDeadlineAt: detail.quoteDeadlineAt ? new Date(detail.quoteDeadlineAt) : null
                    });
                    Ext.each(detail.items || [], function (item) {
                        if (item.materialName) {
                            materialMap[item.materialId] = item.materialName +
                                (item.materialCode ? '（' + item.materialCode + '）' : '');
                        }
                        lineStore.add(Ext.create('Ext.data.Model', {
                            id: item.id,
                            materialId: item.materialId,
                            quantity: item.quantity,
                            requiredDate: item.requiredDate ? new Date(item.requiredDate) : null,
                            remark: item.remark,
                            requestAllocations: item.requestAllocations || []
                        }));
                    });
                    win.setLoading(false);
                }).catch(function (error) {
                    win.setLoading(false);
                    Ext.toast(error.title || '询价单加载失败 (' + error.status + ')');
                });
            } else {
                basic.setValues({projectId: '', title: '', quoteDeadlineAt: null});
            }
            win.show();
        }

        function Publish(record) {
            Ext.Msg.confirm('发布询价单',
                '确定发布「' + Ext.String.htmlEncode(record.get('documentNo')) + '」？发布后明细不可再改。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    if (publishingId === record.get('id')) {
                        return;
                    }
                    publishingId = record.get('id');
                    Hui.util.Api.request({
                        url: 'admin/erp/inquiries/' + record.get('id') + '/publish',
                        method: 'POST',
                        data: {revision: record.get('revision')}
                    }).then(function () {
                        Ext.toast('已发布');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '发布失败 (' + error.status + ')');
                    }).finally(function () {
                        publishingId = null;
                    });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else if (target.getAttribute('data-act') === 'suppliers') {
                manageSuppliers(record);
            } else if (target.getAttribute('data-act') === 'publish') {
                Publish(record);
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
                text: '新增询价单',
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
