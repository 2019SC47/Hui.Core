Ext.define('Hui.view.oa.Visitors', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-visitors',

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

    // OA 访客到访办理（admin/oa/visitors，business_system=oa）。申请由用户端发起、走 workflow 审批，
    // 管理端只有列表与"办理到访/办理离开"两个登记事实的端点（OaVisitorAdminController.cs:13-23），
    // 没有单条详情、没有新增/编辑/撤销/删除 ⇒ 页面不出这些入口。
    // 权限只有一档：060 的一条 UPDATE 把 visitors% 的读与两个写全归到 oa.visitor.manage，
    // 所以能进这一页就能办，页面不按二级动作码门控（印章那对是 oa.seal.execute，形态不同）。
    // 到访链三段：PENDING →（到访）ARRIVED →（离开）LEFT，只有审批通过（status=2）的单子才开门；
    // 驳回与撤销不改写 execution_status，所以"能不能办"必须单据状态与到访状态一起看。
    initComponent: function () {
        var me = this,
            STATUS_TEXT = {0: '草稿', 1: '待审', 2: '通过', 3: '驳回', 4: '撤销'},
            STATUS_TAG = {0: 'hui-tag-off', 1: 'hui-tag-warn', 2: 'hui-tag-ok', 3: 'hui-tag-off', 4: 'hui-tag-off'};

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        // 空串与整串空白都按"没有"处理：接待人姓名是 join 出来的原值，Core 不做 Trim，
        // 库里存过 '   ' 这类脏名字时不能撑出一个看不出内容的空格子
        function dashOf(value) {
            return value && String(value).trim() ? String(value) : '—';
        }

        function textOrDash(value) {
            return Ext.String.htmlEncode(dashOf(value));
        }

        function statusRenderer(value) {
            return '<span class="hui-tag ' + (STATUS_TAG[value] || 'hui-tag-off') + '">' +
                (STATUS_TEXT[value] || value) + '</span>';
        }

        // 到访状态按服务端原值显示，只在单据本身办不了的时候把"待到访"换成中性词，
        // 避免驳回/撤销的行看着像待办
        function executionRenderer(value, metaData, record) {
            if (value === 'ARRIVED') {
                return '<span class="hui-tag hui-tag-ok">在访</span>';
            }
            if (value === 'LEFT') {
                return '<span class="hui-tag hui-tag-off">已离开</span>';
            }
            if (record.get('status') === 2) {
                return '<span class="hui-tag hui-tag-warn">待到访</span>';
            }
            return '<span class="hui-tag hui-tag-off">未办理</span>';
        }

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '单号 / 访客 / 接待人',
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
            S_Execution = Ext.create('Ext.form.field.ComboBox', {
                width: 130,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部到访情况'}, {value: 'PENDING', text: '待到访'},
                        {value: 'ARRIVED', text: '在访'}, {value: 'LEFT', text: '已离开'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: S_Keyword.getValue() || '',
                status: S_Status.getValue() || '',
                executionStatus: S_Execution.getValue() || ''
            };
        }
        //#endregion

        //#region 表格
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'requestNo', 'visitorName', 'contact', 'hostEmployeeId', 'hostEmployeeName',
                'startAt', 'endAt', 'purpose', 'status', 'executionStatus', 'workflowInstanceId',
                'submittedAt', 'approvedAt', 'canceledAt', 'arrivedAt', 'leftAt', 'revision', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/visitors'),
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

        // 接待人姓名是服务端 join 的结果，且这个域是 Inner join（OaVisitorAdminService.cs:20-21）：
        // 接待人员工行被删的申请整条读不到，所以这一列不会出现空值——不会出现"人在单上、名字空着"
        function actionLinks(value, metaData, record) {
            var detail = '<a class="hui-link" data-act="detail">详情</a>',
                mode;

            if (record.get('status') !== 2) {
                return detail;
            }
            mode = record.get('executionStatus');
            if (mode !== 'PENDING' && mode !== 'ARRIVED') {
                return detail;
            }
            return detail + '<span class="hui-col-sep">|</span><a class="hui-link" data-act="' +
                (mode === 'PENDING' ? 'arrive' : 'leave') + '">' +
                (mode === 'PENDING' ? '办理到访' : '办理离开') + '</a>';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载访客申请',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '单号', dataIndex: 'requestNo', width: 190
            }, {
                text: '访客', dataIndex: 'visitorName', width: 150, renderer: Hui.util.GridCrud.qtip
            }, {
                // Contact 可空（Core 是 string?），空值就是 —，不猜"未填写"是什么意思
                text: '联系方式', dataIndex: 'contact', width: 130, renderer: textOrDash
            }, {
                // 这一列走 qtipOf(textOrDash)：脏名字（空串/整串空白）出 —，长名字仍有悬浮提示
                text: '接待人', dataIndex: 'hostEmployeeName', width: 110,
                renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {
                text: '来访开始', dataIndex: 'startAt', width: 150, renderer: fmtDateTime
            }, {
                text: '来访结束', dataIndex: 'endAt', width: 150, renderer: fmtDateTime
            }, {
                text: '事由', dataIndex: 'purpose', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '单据状态', dataIndex: 'status', width: 90, align: 'center', renderer: statusRenderer
            }, {
                text: '到访情况', dataIndex: 'executionStatus', width: 90, align: 'center', renderer: executionRenderer
            }, {
                text: '实际到访', dataIndex: 'arrivedAt', width: 150, renderer: fmtDateTime
            }, {
                text: '实际离开', dataIndex: 'leftAt', width: 150, renderer: fmtDateTime
            }, {
                text: '操作', width: 140, menuDisabled: true, renderer: actionLinks
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 详情与办理
        function openDetail(record) {
            var head = Ext.create('Ext.form.Panel', {
                    bodyPadding: 12,
                    border: false,
                    defaults: {xtype: 'displayfield', width: 380, htmlEncode: true},
                    items: [
                        {name: 'requestNo', fieldLabel: '单号'},
                        {name: 'visitor', fieldLabel: '访客'},
                        {name: 'contact', fieldLabel: '联系方式'},
                        {name: 'host', fieldLabel: '接待人'},
                        {name: 'period', fieldLabel: '来访时段', width: 560},
                        {name: 'purpose', fieldLabel: '事由', width: 560},
                        {name: 'status', fieldLabel: '单据状态'},
                        {name: 'execution', fieldLabel: '到访情况'},
                        {name: 'times', fieldLabel: '时间线', width: 560},
                        {name: 'workflow', fieldLabel: '流程实例', width: 560},
                        {name: 'revision', fieldLabel: '已修改次数'}
                    ]
                }),
                win;

            // 详情没有单条 GET：管理端只有列表这一个投影（OaVisitorAdminController 三个 action），
            // 列表已经把全部字段给齐，就直接用行数据组，不再打一次请求
            head.getForm().setValues({
                requestNo: record.get('requestNo'),
                visitor: record.get('visitorName'),
                contact: record.get('contact') || '—',
                host: dashOf(record.get('hostEmployeeName')),
                period: fmtDateTime(record.get('startAt')) + ' ~ ' + fmtDateTime(record.get('endAt')),
                purpose: record.get('purpose'),
                status: STATUS_TEXT[record.get('status')] || '—',
                execution: executionText(record),
                // 办理时间只给时刻：Core 的 DTO 不下发 arrived_by_user_id / left_by_user_id，
                // 也没有对应姓名字段，摆一串 GUID 对前台没意义
                times: ['提交 ' + fmtDateTime(record.get('submittedAt')), '审批 ' + fmtDateTime(record.get('approvedAt')),
                    '撤销 ' + fmtDateTime(record.get('canceledAt')), '到访 ' + fmtDateTime(record.get('arrivedAt')),
                    '离开 ' + fmtDateTime(record.get('leftAt'))].join('　'),
                workflow: record.get('workflowInstanceId') || '—',
                revision: String(record.get('revision'))
            });

            win = Ext.create('Ext.window.Window', {
                title: '访客申请详情 · ' + Ext.String.htmlEncode(record.get('requestNo')),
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

        function executionText(record) {
            var value = record.get('executionStatus');

            if (value === 'ARRIVED') {
                return '在访';
            }
            if (value === 'LEFT') {
                return '已离开';
            }
            return record.get('status') === 2 ? '待到访' : '未办理';
        }

        // 到访与离开是两个入参完全一样的登记动作（只有 CommandId + ExpectedRevision），
        // 事实由服务端取当前 UTC 时刻写，页面不让用户填时间，也就不产生"填了个假时间"的口子
        function openTransit(record, arrive) {
            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 76, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield', fieldLabel: '访客', value: Ext.String.htmlEncode(record.get('visitorName'))
                    }, {
                        xtype: 'displayfield', fieldLabel: '接待人',
                        value: Ext.String.htmlEncode(dashOf(record.get('hostEmployeeName')))
                    }, {
                        xtype: 'displayfield', fieldLabel: '来访时段',
                        value: fmtDateTime(record.get('startAt')) + ' ~ ' + fmtDateTime(record.get('endAt'))
                    }, {
                        xtype: 'displayfield', fieldLabel: '登记为',
                        value: arrive ? '已到访，稍后可办理离开' : '已离开，这一条到此闭环'
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: (arrive ? '办理到访 · ' : '办理离开 · ') + Ext.String.htmlEncode(record.get('requestNo')),
                width: 420,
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
                    text: arrive ? '确认到访' : '确认离开',
                    handler: function (button) {
                        button.setDisabled(true).setText('办理中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/visitors/' + record.get('id') + (arrive ? '/arrive' : '/leave'),
                            method: 'POST',
                            data: {commandId: newGuid(), expectedRevision: record.get('revision')}
                        }).then(function () {
                            Ext.toast(arrive ? '到访已登记' : '离开已登记');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText(arrive ? '确认到访' : '确认离开');
                            Ext.toast((error && error.title) || '办理失败 (' + error.status + ')');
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
            S_Execution.reset();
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
            } else if (act === 'arrive') {
                openTransit(record, true);
            } else if (act === 'leave') {
                openTransit(record, false);
            }
        });

        //#region 主面板
        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Status, S_Execution, {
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
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: ['->', {
                    text: '刷新列表',
                    iconCls: 'x-fa fa-rotate',
                    ui: 'default-toolbar',
                    handler: ReloadGrid
                }]
            }],
            items: [m_grid]
        }];

        me.callParent(arguments);
    }
});
