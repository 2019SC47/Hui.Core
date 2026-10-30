Ext.define('Hui.view.oa.SupplyRequests', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-supply-requests',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window',
        'Ext.grid.plugin.CellEditing'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 办公用品领用执行（admin/oa/supply-requests，business_system=oa）。申请由用户端发起、走 workflow 审批，
    // 管理端只读列表与单条详情，再对审批通过的申请做实际发放，所以页面没有新增/编辑/删除。
    // 单据状态 OaRequestStatuses 0草稿/1待审/2通过/3驳回/4撤销；执行状态只有 PENDING/ISSUED
    // （OaSupplyEntities.cs:33 默认 PENDING，OaSupplyAdminService.cs:283 发放后置 ISSUED）。
    // 权限两档：读取与详情落 oa.supply.manage，实际发放落 oa.supply.issue
    // （Core/sql/seed/050_oa_supply_permissions.sql 按 url 前缀与 POST issue 路径归组）。
    // 详情与发放都调 GET supply-requests/{id}：Core 的单条端点是加载明细的唯一来源（列表投影不带 items）。
    initComponent: function () {
        var me = this,
            STATUS_TEXT = {0: '草稿', 1: '待审', 2: '通过', 3: '驳回', 4: '撤销'},
            STATUS_TAG = {0: 'hui-tag-off', 1: 'hui-tag-warn', 2: 'hui-tag-ok', 3: 'hui-tag-off', 4: 'hui-tag-off'},
            EXEC_TEXT = {PENDING: '待发放', ISSUED: '已发放'};

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        function formatQty(value) {
            return value === null || value === undefined ? '—' : Ext.util.Format.number(value, '0.####');
        }

        function can(code) {
            return !!(window.AppPermissions && window.AppPermissions.can(code));
        }

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        function statusRenderer(value) {
            return '<span class="hui-tag ' + (STATUS_TAG[value] || 'hui-tag-off') + '">' +
                (STATUS_TEXT[value] || value) + '</span>';
        }

        function execRenderer(value) {
            return '<span class="hui-tag ' + (value === 'ISSUED' ? 'hui-tag-ok' : 'hui-tag-warn') + '">' +
                (EXEC_TEXT[value] || textOrDash(value)) + '</span>';
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '单号 / 申请人 / 事由',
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
                    data: [{value: '', text: '全部状态'}].concat(Ext.Object.getKeys(STATUS_TEXT).map(function (key) {
                        return {value: key, text: STATUS_TEXT[key]};
                    }))
                },
                value: ''
            }),
            S_Exec = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [
                        {value: '', text: '全部执行'},
                        {value: 'PENDING', text: '待发放'},
                        {value: 'ISSUED', text: '已发放'}
                    ]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: S_Keyword.getValue() || '',
                status: S_Status.getValue() || '',
                executionStatus: S_Exec.getValue() || ''
            };
        }
        //#endregion

        //#region 表格
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'requestNo', 'applicantUserId', 'employeeId', 'applicantName', 'departmentId',
                'purpose', 'status', 'executionStatus', 'workflowInstanceId', 'submittedAt', 'approvedAt',
                'canceledAt', 'issuedAt', 'issuedBy', 'revision', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/supply-requests'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
            },
            listeners: {
                beforeload: function (store) {
                    Ext.apply(store.proxy.extraParams, GetSearch());
                }
            }
        });

        function actionLinks(value, metaData, record) {
            var detail = '<a class="hui-link" data-act="detail">详情</a>';

            // 只有审批通过且未发放才是发放对象（IssueAsync 守卫：Status==Approved && ExecutionStatus=="PENDING"）
            if (record.get('status') !== 2 || record.get('executionStatus') !== 'PENDING') {
                return detail;
            }
            // 实际发放是 oa.supply.issue，只有 manage 的角色点了只拿到 403
            if (!can('oa.supply.issue')) {
                return detail + '<span class="hui-col-sep">|</span><span class="hui-cell-sub">无发放权限</span>';
            }
            return detail + '<span class="hui-col-sep">|</span><a class="hui-link" data-act="issue">发放</a>';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载领用申请',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '单号', dataIndex: 'requestNo', width: 200
            }, {
                text: '申请人', dataIndex: 'applicantName', width: 110, renderer: textOrDash
            }, {
                text: '领用事由', dataIndex: 'purpose', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '单据状态', dataIndex: 'status', width: 90, align: 'center', renderer: statusRenderer
            }, {
                text: '执行状态', dataIndex: 'executionStatus', width: 90, align: 'center', renderer: execRenderer
            }, {
                text: '申请时间', dataIndex: 'createdAt', width: 150, renderer: formatTime
            }, {
                text: '版本', dataIndex: 'revision', width: 60, align: 'center'
            }, {
                text: '操作', width: 150, menuDisabled: true, renderer: actionLinks
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 明细表格（详情与发放共用）
        function buildItemColumns(editable) {
            var columns = [{
                text: '#', dataIndex: 'lineNo', width: 50, align: 'center'
            }, {
                text: '编码', dataIndex: 'supplyCode', width: 120
            }, {
                text: '名称', dataIndex: 'supplyName', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '单位', dataIndex: 'unit', width: 70, renderer: textOrDash
            }, {
                text: '申请数量', dataIndex: 'quantity', width: 100, align: 'right', renderer: formatQty
            }];

            if (editable) {
                columns.push({
                    text: '本次发放', dataIndex: 'issueQty', width: 110, align: 'right',
                    renderer: formatQty,
                    // 上限是每行申请数量，Editor 只能给静态范围，真实越界在提交前逐行校验
                    editor: {xtype: 'numberfield', minValue: 0.0001, maxValue: 99999999999999.9999, decimalPrecision: 4}
                });
            } else {
                columns.push({
                    text: '已发放', dataIndex: 'issuedQuantity', width: 100, align: 'right', renderer: formatQty
                });
            }
            return columns;
        }

        function buildItemGrid(dto, editable) {
            var items = (dto && dto.items) || [],
                itemStore = Ext.create('Ext.data.JsonStore', {
                    fields: ['id', 'lineNo', 'supplyId', 'supplyCode', 'supplyName', 'unit', 'quantity',
                        'issuedQuantity', 'issueQty'],
                    data: items.map(function (item) {
                        // 发放默认取申请数量（Core 要求覆盖全部明细且不超过申请数量）
                        return Ext.apply({issueQty: item.quantity}, item);
                    })
                });

            return Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                sortableColumns: false,
                plugins: editable ? {ptype: 'cellediting', clicksToEdit: 1} : null,
                store: itemStore,
                viewConfig: {deferEmptyText: false, emptyText: '没有明细', stripeRows: true},
                columns: buildItemColumns(editable)
            });
        }
        //#endregion

        //#region 详情与发放
        function openDetail(record) {
            Hui.util.Api.request({url: 'admin/oa/supply-requests/' + record.get('id')}).then(function (dto) {
                var head = Ext.create('Ext.form.Panel', {
                        bodyPadding: 12,
                        border: false,
                        defaults: {xtype: 'displayfield', width: 380, htmlEncode: true},
                        items: [
                            {name: 'requestNo', fieldLabel: '单号'},
                            {name: 'applicant', fieldLabel: '申请人'},
                            {name: 'status', fieldLabel: '单据状态'},
                            {name: 'executionStatus', fieldLabel: '执行状态'},
                            {name: 'purpose', fieldLabel: '领用事由', width: 560},
                            {name: 'createdAt', fieldLabel: '申请时间'},
                            {name: 'submittedAt', fieldLabel: '提交时间'},
                            {name: 'approvedAt', fieldLabel: '通过时间'},
                            {name: 'canceledAt', fieldLabel: '撤销时间'},
                            {name: 'issuedAt', fieldLabel: '发放时间'},
                            {name: 'workflow', fieldLabel: '流程实例', width: 560},
                            {name: 'revision', fieldLabel: '已修改次数'}
                        ]
                    }),
                    itemGrid = buildItemGrid(dto, false),
                    win;

                head.getForm().setValues({
                    requestNo: dto.requestNo,
                    applicant: dto.applicantName || '—',
                    status: STATUS_TEXT[dto.status] || '—',
                    executionStatus: EXEC_TEXT[dto.executionStatus] || textOrDash(dto.executionStatus),
                    purpose: dto.purpose,
                    createdAt: formatTime(dto.createdAt),
                    submittedAt: formatTime(dto.submittedAt),
                    approvedAt: formatTime(dto.approvedAt),
                    canceledAt: formatTime(dto.canceledAt),
                    issuedAt: formatTime(dto.issuedAt),
                    workflow: dto.workflowInstanceId || '—',
                    revision: String(dto.revision)
                });

                win = Ext.create('Ext.window.Window', {
                    title: '领用申请详情 · ' + Ext.String.htmlEncode(dto.requestNo),
                    width: 760,
                    height: 540,
                    modal: true,
                    constrain: true,
                    layout: 'vbox',
                    items: [head, Ext.apply(itemGrid, {flex: 1, width: '100%'})],
                    buttons: [{
                        text: '关闭',
                        handler: function () {
                            win.close();
                        }
                    }]
                });

                win.show();
            }, function (error) {
                Ext.toast((error && error.title) || '加载详情失败 (' + error.status + ')');
            });
        }

        function openIssuer(record) {
            Hui.util.Api.request({url: 'admin/oa/supply-requests/' + record.get('id')}).then(function (dto) {
                var head = Ext.create('Ext.form.Panel', {
                        bodyPadding: 12,
                        border: false,
                        defaults: {xtype: 'displayfield', width: 380, htmlEncode: true},
                        items: [
                            {name: 'requestNo', fieldLabel: '单号'},
                            {name: 'applicant', fieldLabel: '申请人'},
                            {name: 'purpose', fieldLabel: '领用事由', width: 560}
                        ]
                    }),
                    itemGrid = buildItemGrid(dto, true),
                    win;

                head.getForm().setValues({
                    requestNo: dto.requestNo,
                    applicant: dto.applicantName || '—',
                    purpose: dto.purpose
                });

                win = Ext.create('Ext.window.Window', {
                    title: '领用发放 · ' + Ext.String.htmlEncode(dto.requestNo),
                    width: 700,
                    height: 500,
                    modal: true,
                    constrain: true,
                    layout: 'vbox',
                    items: [head, Ext.apply(itemGrid, {flex: 1, width: '100%'})],
                    buttons: [{
                        text: '取消',
                        handler: function () {
                            win.close();
                        }
                    }, {
                        text: '确认发放',
                        handler: function (button) {
                            var editing = itemGrid.findPlugin('cellediting'),
                                rows = [],
                                invalid = false;

                            if (editing && editing.editing) {
                                editing.completeEdit();
                            }
                            // Core 要求覆盖全部明细、数量大于零且不超过申请数量；越界在这里先挡，不让服务端白拒一次
                            itemGrid.getStore().each(function (item) {
                                var qty = item.get('issueQty');
                                if (qty === null || qty === undefined || qty <= 0 ||
                                        qty > item.get('quantity')) {
                                    invalid = true;
                                    return false;
                                }
                                rows.push({requestItemId: item.get('id'), quantity: qty});
                            });
                            if (invalid || !rows.length) {
                                Ext.toast('本次发放数量必须大于零且不超过申请数量');
                                return;
                            }
                            button.setDisabled(true).setText('发放中...');
                            Hui.util.Api.request({
                                url: 'admin/oa/supply-requests/' + record.get('id') + '/issue',
                                method: 'POST',
                                data: {
                                    commandId: newGuid(),
                                    expectedRevision: record.get('revision'),
                                    items: rows
                                }
                            }).then(function () {
                                Ext.toast('发放成功');
                                win.close();
                                ReloadGrid();
                            }).catch(function (error) {
                                button.setDisabled(false).setText('确认发放');
                                Ext.toast((error && error.title) || '发放失败 (' + error.status + ')');
                            });
                        }
                    }]
                });

                win.show();
            }, function (error) {
                Ext.toast((error && error.title) || '加载明细失败 (' + error.status + ')');
            });
        }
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
            S_Status.reset();
            S_Exec.reset();
            Search();
        }
        //#endregion

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10),
                act;

            if (!target) {
                return;
            }
            act = target.getAttribute('data-act');
            if (act === 'detail') {
                openDetail(record);
            } else if (act === 'issue') {
                openIssuer(record);
            }
        });

        //#region 主面板
        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Status, S_Exec, {
                text: '查询',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: Search
            }, {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: Reset
            }]
        }, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);
    }
});
