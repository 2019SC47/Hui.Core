Ext.define('Hui.view.oa.VehicleRequests', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-vehicle-requests',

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

    // 用车申请派车执行（admin/oa/vehicle-requests，business_system=oa）。申请由用户端发起、走 workflow 审批，
    // 管理端只读 + 对审批通过的申请派车，再对派车单出车/归车，所以页面没有新增/编辑/删除。
    // 单据状态 OaRequestStatuses 0草稿/1待审/2通过/3驳回/4撤销；派车单状态 OaVehicleDispatchStatuses
    // ASSIGNED/DEPARTED/RETURNED（OaConstants.cs:83-88）。
    // 权限两档：读取/派车状态看 oa.vehicle.dispatch 时，读端点是 oa.vehicle.manage（058 按 url 前缀归组：
    // vehicles% 与 vehicle-requests% 都是 manage），派车/出车/归车落 oa.vehicle.dispatch。
    initComponent: function () {
        var me = this,
            STATUS_TEXT = {0: '草稿', 1: '待审', 2: '通过', 3: '驳回', 4: '撤销'},
            STATUS_TAG = {0: 'hui-tag-off', 1: 'hui-tag-warn', 2: 'hui-tag-ok', 3: 'hui-tag-off', 4: 'hui-tag-off'},
            vehicleCandidates = [],
            driverCandidates = [];

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        function statusRenderer(value) {
            return '<span class="hui-tag ' + (STATUS_TAG[value] || 'hui-tag-off') + '">' +
                (STATUS_TEXT[value] || value) + '</span>';
        }

        function dispatchRenderer(value) {
            if (value === 'RETURNED') {
                return '<span class="hui-tag hui-tag-ok">已归车</span>';
            }
            if (value === 'DEPARTED') {
                return '<span class="hui-tag hui-tag-warn">已出车</span>';
            }
            if (value === 'ASSIGNED') {
                return '<span class="hui-tag hui-tag-warn">已派车</span>';
            }
            return '<span class="hui-tag hui-tag-off">未派车</span>';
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
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '单号 / 目的地 / 事由 / 申请人',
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
            // Core 的 From/To 是"用车时间段与查询窗口有交集"（EndAt > From 且 StartAt < To），
            // 且 To <= From 直接业务失败，所以两个都填时前端不预判，交给服务端那句提示
            S_From = Ext.create('Ext.form.field.Date', {
                width: 130, format: 'Y-m-d', emptyText: '用车起始'
            }),
            S_To = Ext.create('Ext.form.field.Date', {
                width: 130, format: 'Y-m-d', emptyText: '用车截止'
            });

        function GetSearch() {
            return {
                keyword: S_Keyword.getValue() || '',
                status: S_Status.getValue() || '',
                from: S_From.getValue() ? Ext.Date.format(S_From.getValue(), 'Y-m-d') : '',
                to: S_To.getValue() ? Ext.Date.format(S_To.getValue(), 'Y-m-d') : ''
            };
        }
        //#endregion

        //#region 表格
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'requestNo', 'applicantUserId', 'applicantName', 'vehicleId', 'vehiclePlateNo',
                'vehicleName', 'startAt', 'endAt', 'destination', 'passengerCount', 'purpose', 'bookingId',
                'status', 'workflowInstanceId', 'submittedAt', 'approvedAt', 'canceledAt', 'revision', 'createdAt',
                'dispatchId', 'assignedVehicleId', 'assignedPlateNo', 'driverEmployeeId', 'driverName',
                'dispatchStatus', 'departedAt', 'returnedAt', 'startKm', 'endKm', 'dispatchRevision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/vehicle-requests'),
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
            var detail = '<a class="hui-link" data-act="detail">详情</a>',
                act = null,
                label;

            if (record.get('dispatchStatus') === 'DEPARTED') {
                act = 'return';
            } else if (record.get('dispatchStatus') === 'ASSIGNED') {
                act = 'depart';
            } else if (record.get('status') === 2 && !record.get('bookingId') && !record.get('dispatchId')) {
                // 审批通过且还没派车才是派车对象（Core 的 DispatchAsync 守卫：Approved && BookingId 为空）
                act = 'dispatch';
            }
            if (!act) {
                return detail;
            }
            // 派车/出车/归车都是 oa.vehicle.dispatch（058 第二组 UPDATE），只有 manage 的角色点了只拿到 403
            if (!can('oa.vehicle.dispatch')) {
                return detail + '<span class="hui-col-sep">|</span><span class="hui-cell-sub">无派车权限</span>';
            }
            label = act === 'dispatch' ? '派车' : act === 'depart' ? '出车' : '归车';
            return detail + '<span class="hui-col-sep">|</span><a class="hui-link" data-act="' + act + '">' + label + '</a>';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载用车申请',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '单号', dataIndex: 'requestNo', width: 180
            }, {
                text: '申请人', dataIndex: 'applicantName', width: 110, renderer: textOrDash
            }, {
                text: '目的地', dataIndex: 'destination', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '用车时间', dataIndex: 'startAt', width: 155, renderer: function (value, metaData, record) {
                    return formatTime(value) + ' ~ ' + formatTime(record.get('endAt'));
                }
            }, {
                text: '人数', dataIndex: 'passengerCount', width: 70, align: 'center'
            }, {
                text: '单据状态', dataIndex: 'status', width: 90, align: 'center', renderer: statusRenderer
            }, {
                text: '派车情况', dataIndex: 'dispatchStatus', width: 100, align: 'center', renderer: dispatchRenderer
            }, {
                // 实际派给的车辆与司机都由 FillDispatchAsync 从派车单补出（OaVehicleAdminService.cs:335-363），
                // 车辆行/司机行被删就是 null，前端显示空态而不是伪造值
                text: '车辆 / 司机', dataIndex: 'assignedPlateNo', width: 170, renderer: function (value, metaData, record) {
                    var driver = record.get('driverName'),
                        plate = value || record.get('vehiclePlateNo');

                    if (!plate && !driver) {
                        return '—';
                    }
                    return Ext.String.htmlEncode((plate || '—') + ' / ' + (driver || '—'));
                }
            }, {
                text: '版本', dataIndex: 'revision', width: 60, align: 'center'
            }, {
                text: '操作', width: 150, menuDisabled: true, renderer: actionLinks
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 详情与派车/出车/归车
        function openDetail(record) {
            var head = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                border: false,
                defaults: {xtype: 'displayfield', width: 380, htmlEncode: true},
                items: [
                    {name: 'requestNo', fieldLabel: '单号'},
                    {name: 'applicant', fieldLabel: '申请人'},
                    {name: 'destination', fieldLabel: '目的地', width: 560},
                    {name: 'times', fieldLabel: '用车时间', width: 560},
                    {name: 'passengerCount', fieldLabel: '乘车人数'},
                    {name: 'status', fieldLabel: '单据状态'},
                    {name: 'dispatchStatus', fieldLabel: '派车情况'},
                    {name: 'vehicle', fieldLabel: '车辆'},
                    {name: 'driver', fieldLabel: '司机'},
                    {name: 'departedAt', fieldLabel: '出车时间'},
                    {name: 'returnedAt', fieldLabel: '归车时间'},
                    {name: 'kms', fieldLabel: '里程'},
                    {name: 'purpose', fieldLabel: '用车事由', width: 560},
                    {name: 'workflow', fieldLabel: '流程实例', width: 560},
                    {name: 'revision', fieldLabel: '已修改次数'}
                ]
            });

            // 详情吃列表行数据：Core 没有单条 GET，OaVehicleRequestAdminDto 的列表投影与详情完全同形状，不再打一次
            head.getForm().setValues({
                requestNo: record.get('requestNo'),
                applicant: record.get('applicantName') || '—',
                destination: record.get('destination'),
                times: formatTime(record.get('startAt')) + ' ~ ' + formatTime(record.get('endAt')),
                passengerCount: String(record.get('passengerCount')),
                status: STATUS_TEXT[record.get('status')] || '—',
                dispatchStatus: record.get('dispatchStatus') === 'RETURNED' ? '已归车' :
                    record.get('dispatchStatus') === 'DEPARTED' ? '已出车' :
                        record.get('dispatchStatus') === 'ASSIGNED' ? '已派车' : '未派车',
                vehicle: record.get('assignedPlateNo') || record.get('vehiclePlateNo') || '—',
                driver: record.get('driverName') || '—',
                departedAt: formatTime(record.get('departedAt')),
                returnedAt: formatTime(record.get('returnedAt')),
                kms: (record.get('startKm') === null || record.get('startKm') === undefined ? '—' : String(record.get('startKm'))) +
                    ' ~ ' + (record.get('endKm') === null || record.get('endKm') === undefined ? '—' : String(record.get('endKm'))),
                purpose: record.get('purpose'),
                workflow: record.get('workflowInstanceId') || '—',
                revision: String(record.get('revision'))
            });

            var win = Ext.create('Ext.window.Window', {
                title: '用车申请详情 · ' + Ext.String.htmlEncode(record.get('requestNo')),
                width: 720,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [head],
                buttons: [{
                    text: '关闭',
                    handler: function () {
                        win.close();
                    }
                }]
            });

            win.show();
        }

        function openDispatcher(record) {
            // 候选车辆只取本组织启用的：Core 会拒停用车（"车辆已停用，不能派车。"），
            // 并把核载不足的（"车辆核载人数不足。"）先筛掉，不让用户选出必被拒的车
            var options = [{value: '', text: '请选择车辆'}];

            Ext.each(vehicleCandidates, function (vehicle) {
                if (vehicle.capacity >= record.get('passengerCount')) {
                    options.push({value: vehicle.id, text: vehicle.plateNo + ' ' + vehicle.name + '（核载 ' + vehicle.capacity + '）'});
                }
            });

            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 88, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield', fieldLabel: '单号', value: Ext.String.htmlEncode(record.get('requestNo'))
                    }, {
                        xtype: 'displayfield', fieldLabel: '目的地', value: Ext.String.htmlEncode(record.get('destination')),
                        width: 380
                    }, {
                        xtype: 'displayfield', fieldLabel: '用车时间',
                        value: formatTime(record.get('startAt')) + ' ~ ' + formatTime(record.get('endAt')), width: 380
                    }, {
                        xtype: 'displayfield', fieldLabel: '乘车人数', value: String(record.get('passengerCount'))
                    }, {
                        xtype: 'combobox', name: 'vehicleId', fieldLabel: '派车车辆', editable: false,
                        queryMode: 'local', displayField: 'text', valueField: 'value', forceSelection: true,
                        allowBlank: false, blankText: '请选择车辆',
                        store: {fields: ['value', 'text'], data: options},
                        emptyText: '本组织没有核载足够的启用车辆'
                    }, {
                        xtype: 'combobox', name: 'driverEmployeeId', fieldLabel: '司机', editable: false,
                        queryMode: 'local', displayField: 'text', valueField: 'value', forceSelection: true,
                        allowBlank: false, blankText: '请选择司机',
                        store: {fields: ['value', 'text'], data: driverCandidates}
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '派车 · ' + Ext.String.htmlEncode(record.get('requestNo')),
                width: 520,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '确认派车',
                    handler: function (button) {
                        var basic = form.getForm();
                        if (!basic.isValid()) {
                            return;
                        }
                        button.setDisabled(true).setText('派车中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/vehicle-requests/' + record.get('id') + '/dispatch',
                            method: 'POST',
                            data: Ext.apply({commandId: newGuid(), expectedRevision: record.get('revision')}, basic.getValues())
                        }).then(function () {
                            Ext.toast('派车成功');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确认派车');
                            Ext.toast((error && error.title) || '派车失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openDepart(record) {
            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 88, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield', fieldLabel: '单号', value: Ext.String.htmlEncode(record.get('requestNo'))
                    }, {
                        xtype: 'displayfield', fieldLabel: '车辆',
                        value: Ext.String.htmlEncode(record.get('assignedPlateNo') || '—')
                    }, {
                        xtype: 'displayfield', fieldLabel: '司机', value: Ext.String.htmlEncode(record.get('driverName') || '—')
                    }, {
                        xtype: 'numberfield', name: 'startKm', fieldLabel: '出车里程', allowBlank: false,
                        blankText: '请输入出车里程', minValue: 0, maxValue: 999999999, decimalPrecision: 1
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '出车 · ' + Ext.String.htmlEncode(record.get('requestNo')),
                width: 440,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '确认出车',
                    handler: function (button) {
                        var basic = form.getForm();
                        if (!basic.isValid()) {
                            return;
                        }
                        button.setDisabled(true).setText('出车中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/vehicle-dispatches/' + record.get('dispatchId') + '/depart',
                            method: 'POST',
                            data: Ext.apply({commandId: newGuid(), expectedRevision: record.get('dispatchRevision')}, basic.getValues())
                        }).then(function () {
                            Ext.toast('出车已登记');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确认出车');
                            Ext.toast((error && error.title) || '出车失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openReturner(record) {
            var startKm = record.get('startKm'),
                form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 88, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield', fieldLabel: '单号', value: Ext.String.htmlEncode(record.get('requestNo'))
                    }, {
                        xtype: 'displayfield', fieldLabel: '车辆',
                        value: Ext.String.htmlEncode(record.get('assignedPlateNo') || '—')
                    }, {
                        xtype: 'displayfield', fieldLabel: '司机', value: Ext.String.htmlEncode(record.get('driverName') || '—')
                    }, {
                        xtype: 'displayfield', fieldLabel: '出车里程',
                        value: (startKm === null || startKm === undefined) ? '—' : String(startKm)
                    }, {
                        xtype: 'numberfield', name: 'endKm', fieldLabel: '归车里程', allowBlank: false,
                        blankText: '请输入归车里程', minValue: (startKm || 0), maxValue: 999999999,
                        minValueText: '归车里程不能小于出车里程', decimalPrecision: 1
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '归车 · ' + Ext.String.htmlEncode(record.get('requestNo')),
                width: 440,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '确认归车',
                    handler: function (button) {
                        var basic = form.getForm();
                        if (!basic.isValid()) {
                            return;
                        }
                        button.setDisabled(true).setText('归车中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/vehicle-dispatches/' + record.get('dispatchId') + '/return',
                            method: 'POST',
                            data: Ext.apply({commandId: newGuid(), expectedRevision: record.get('dispatchRevision')}, basic.getValues())
                        }).then(function () {
                            Ext.toast('归车已登记');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确认归车');
                            Ext.toast((error && error.title) || '归车失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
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
            S_From.reset();
            S_To.reset();
            Search();
        }

        // 候选车辆按当前组织启用车辆取（Core 的台账本身就是 org 作用域，且停用车不能派）
        function loadVehicles() {
            return Hui.util.Api.request({url: 'admin/oa/vehicles?enabled=true&pageIndex=1&pageSize=200'}).then(function (page) {
                vehicleCandidates = (page && page.items) || [];
            }, function () {
                // 候选拉不到只影响派车下拉，主表照常浏览
            });
        }

        // 司机必须是当前组织在职员工（DispatchAsync 守卫 driverEmployeeId 对应 SEmployee state=1），
        // employees 的 orgId 是可选条件，不传会把别家公司的人摆进下拉
        function loadDrivers() {
            return Hui.util.Api.request({
                url: 'admin/system/employees?orgId=' + encodeURIComponent(Hui.util.Session.getOrgId()) +
                    '&state=1&pageIndex=1&pageSize=200'
            }).then(function (page) {
                driverCandidates = [];
                Ext.each((page && page.items) || [], function (emp) {
                    driverCandidates.push({value: emp.id, text: emp.name + '（' + emp.employeeNo + '）'});
                });
            }, function () {
                // 候选拉不到只影响司机下拉，主表照常浏览
            });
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
            } else if (act === 'dispatch') {
                openDispatcher(record);
            } else if (act === 'depart') {
                openDepart(record);
            } else if (act === 'return') {
                openReturner(record);
            }
        });

        //#region 主面板
        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Status, S_From, S_To, {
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

        me.on('afterrender', function () {
            loadVehicles();
            loadDrivers();
        }, me, {single: true});

        me.callParent(arguments);
    }
});
