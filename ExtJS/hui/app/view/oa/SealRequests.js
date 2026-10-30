Ext.define('Hui.view.oa.SealRequests', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-seal-requests',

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

    // 用印申请执行（admin/oa/seal-requests，business_system=oa）。申请由用户端发起、走 workflow 审批，
    // 管理端只读 + 登记实际用印事实（ExecuteAsync），所以页面没有新增/编辑/删除。
    // 单据状态 OaRequestStatuses 0草稿/1待审/2通过/3驳回/4撤销；执行状态库里只有 PENDING/EXECUTED，
    // 撤销与驳回不改执行状态（OaSealAdminService.cs:112-118），所以"能不能执行"必须两个字段一起看。
    // 权限两档：读取要 oa.seal.manage，执行要 oa.seal.execute（seed/043:30-34 按 url 分开）。
    initComponent: function () {
        var me = this,
            STATUS_TEXT = {0: '草稿', 1: '待审', 2: '通过', 3: '驳回', 4: '撤销'},
            STATUS_TAG = {0: 'hui-tag-off', 1: 'hui-tag-warn', 2: 'hui-tag-ok', 3: 'hui-tag-off', 4: 'hui-tag-off'},
            sealCandidates = [];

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

        // 执行状态按服务端原值显示，只在单据本身已经不能执行时把"待执行"换成中性词，
        // 避免驳回/撤销的行看着像待办
        function executionRenderer(value, metaData, record) {
            if (value === 'EXECUTED') {
                return '<span class="hui-tag hui-tag-ok">已执行</span>';
            }
            if (record.get('status') === 2) {
                return '<span class="hui-tag hui-tag-warn">待执行</span>';
            }
            return '<span class="hui-tag hui-tag-off">未执行</span>';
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
                emptyText: '单号 / 文档标题 / 申请人',
                selectOnFocus: true
            }),
            S_Seal = Ext.create('Ext.form.field.ComboBox', {
                width: 180,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部印章'}]},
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
                    data: [{value: '', text: '全部状态'}].concat(Ext.Object.getKeys(STATUS_TEXT).map(function (key) {
                        return {value: key, text: STATUS_TEXT[key]};
                    }))
                },
                value: ''
            }),
            S_Execution = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部执行情况'}, {value: 'PENDING', text: '待执行'}, {value: 'EXECUTED', text: '已执行'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: S_Keyword.getValue() || '',
                sealId: S_Seal.getValue() || '',
                status: S_Status.getValue() || '',
                executionStatus: S_Execution.getValue() || ''
            };
        }
        //#endregion

        //#region 表格
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'requestNo', 'applicantUserId', 'employeeId', 'applicantName', 'departmentId',
                'sealId', 'sealCode', 'sealName', 'documentTitle', 'copies', 'purpose', 'status', 'executionStatus',
                'workflowInstanceId', 'submittedAt', 'approvedAt', 'canceledAt', 'usedAt', 'usedBy', 'actualCopies',
                'revision', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/seal-requests'),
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

            // 只有"审批通过 + 待执行"才可能执行，其余状态服务端直接 403，链接就不出
            if (record.get('status') !== 2 || record.get('executionStatus') !== 'PENDING') {
                return detail;
            }
            // 执行是 oa.seal.execute（seed/043 只给 SYSTEM_ADMIN/PLATFORM_OPS），只有 manage 的角色点了只拿到 403
            if (!can('oa.seal.execute')) {
                return detail + '<span class="hui-col-sep">|</span><span class="hui-cell-sub">无执行权限</span>';
            }
            return detail + '<span class="hui-col-sep">|</span><a class="hui-link" data-act="execute">登记用印</a>';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载用印申请',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '单号', dataIndex: 'requestNo', width: 190
            }, {
                text: '申请人', dataIndex: 'applicantName', width: 110, renderer: textOrDash
            }, {
                // 印章编码与名称都由列表投影给出（OaSealAdminService.cs:160-189），不再按 sealId 反查台账
                text: '印章', dataIndex: 'sealCode', width: 170, renderer: function (value, metaData, record) {
                    return Ext.String.htmlEncode(value + ' ' + record.get('sealName'));
                }
            }, {
                text: '文档标题', dataIndex: 'documentTitle', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '申请份数', dataIndex: 'copies', width: 80, align: 'center'
            }, {
                text: '实际份数', dataIndex: 'actualCopies', width: 80, align: 'center',
                renderer: function (value) {
                    return (value === null || value === undefined) ? '—' : value;
                }
            }, {
                text: '单据状态', dataIndex: 'status', width: 90, align: 'center', renderer: statusRenderer
            }, {
                text: '执行情况', dataIndex: 'executionStatus', width: 90, align: 'center', renderer: executionRenderer
            }, {
                text: '用印时间', dataIndex: 'usedAt', width: 150, renderer: formatTime
            }, {
                text: '版本', dataIndex: 'revision', width: 60, align: 'center'
            }, {
                text: '操作', width: 130, menuDisabled: true, renderer: actionLinks
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 详情与执行
        function openDetail(record) {
            var head = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                border: false,
                defaults: {xtype: 'displayfield', width: 380, htmlEncode: true},
                items: [
                    {name: 'requestNo', fieldLabel: '单号'},
                    {name: 'applicant', fieldLabel: '申请人'},
                    {name: 'seal', fieldLabel: '印章'},
                    {name: 'documentTitle', fieldLabel: '文档标题', width: 560},
                    {name: 'copies', fieldLabel: '申请份数'},
                    {name: 'status', fieldLabel: '单据状态'},
                    {name: 'execution', fieldLabel: '执行情况'},
                    {name: 'purpose', fieldLabel: '用途', width: 560},
                    {name: 'times', fieldLabel: '时间线', width: 560},
                    {name: 'actual', fieldLabel: '实际份数'},
                    {name: 'workflow', fieldLabel: '流程实例', width: 560},
                    {name: 'revision', fieldLabel: '已修改次数'}
                ]
            });

            // 详情与列表是同一条投影（OaSealRequestAdminDto），Core 的单条 GET 不多给任何字段，就不再打一次
            head.getForm().setValues({
                requestNo: record.get('requestNo'),
                applicant: record.get('applicantName') || '—',
                seal: record.get('sealCode') + ' ' + record.get('sealName'),
                documentTitle: record.get('documentTitle'),
                copies: String(record.get('copies')),
                status: STATUS_TEXT[record.get('status')] || '—',
                execution: record.get('executionStatus') === 'EXECUTED' ? '已执行' :
                    (record.get('status') === 2 ? '待执行' : '未执行'),
                purpose: record.get('purpose'),
                times: ['提交 ' + formatTime(record.get('submittedAt')), '审批 ' + formatTime(record.get('approvedAt')),
                    '撤销 ' + formatTime(record.get('canceledAt')), '用印 ' + formatTime(record.get('usedAt'))].join('　'),
                actual: record.get('actualCopies') === null || record.get('actualCopies') === undefined ?
                    '—' : String(record.get('actualCopies')),
                // 登记人不显示：Core 只下发 UsedBy 这个用户 id、没有姓名（OaSealRequestAdminDto 继承的用户端 DTO），
                // 摆一串 GUID 对业务没意义，也不为了一个字段去拉用户全集拼名字
                workflow: record.get('workflowInstanceId') || '—',
                revision: String(record.get('revision'))
            });

            var win = Ext.create('Ext.window.Window', {
                title: '用印申请详情 · ' + Ext.String.htmlEncode(record.get('requestNo')),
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

        function openExecutor(record) {
            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 88, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield', fieldLabel: '文档标题', value: Ext.String.htmlEncode(record.get('documentTitle'))
                    }, {
                        xtype: 'displayfield', fieldLabel: '印章',
                        value: Ext.String.htmlEncode(record.get('sealCode') + ' ' + record.get('sealName'))
                    }, {
                        xtype: 'displayfield', fieldLabel: '申请份数', value: String(record.get('copies'))
                    }, {
                        xtype: 'numberfield', name: 'copies', fieldLabel: '实际用印份数', allowBlank: false,
                        blankText: '请输入实际份数', minValue: 1, maxValue: record.get('copies'),
                        minText: '实际用印份数至少 {0} 份',
                        maxText: '实际用印份数不能超过审批的 {0} 份',
                        decimalPrecision: 0, value: record.get('copies'),
                        emptyText: '不得超过审批份数 ' + record.get('copies')
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '登记用印 · ' + Ext.String.htmlEncode(record.get('requestNo')),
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
                    text: '确认登记',
                    handler: function (button) {
                        var basic = form.getForm();
                        if (!basic.isValid()) {
                            return;
                        }
                        button.setDisabled(true).setText('登记中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/seal-requests/' + record.get('id') + '/execute',
                            method: 'POST',
                            data: Ext.apply({commandId: newGuid(), expectedRevision: record.get('revision')}, basic.getValues())
                        }).then(function () {
                            Ext.toast('用印已登记');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确认登记');
                            Ext.toast((error && error.title) || '登记失败 (' + error.status + ')');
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
            S_Seal.setValue('');
            S_Status.reset();
            S_Execution.reset();
            Search();
        }

        // 印章筛选候选按当前组织取（Core 的台账本身就是 org 作用域），停用的也要留着：
        // 历史单据可能挂在停用印章上，筛掉就查不出那几条
        function loadSeals() {
            return Hui.util.Api.request({url: 'admin/oa/seals?pageIndex=1&pageSize=500'}).then(function (page) {
                sealCandidates = [{value: '', text: '全部印章'}];
                Ext.each((page && page.items) || [], function (seal) {
                    sealCandidates.push({value: seal.id, text: seal.code + ' ' + seal.name + (seal.enabled ? '' : '（停用）')});
                });
                S_Seal.getStore().loadData(sealCandidates);
            }, function () {
                // 候选拉不到只影响印章筛选，主表照常浏览
            });
        }
        //#endregion

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);
            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'detail') {
                openDetail(record);
            } else if (target.getAttribute('data-act') === 'execute') {
                openExecutor(record);
            }
        });

        //#region 主面板
        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Seal, S_Status, S_Execution, {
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

        me.on('afterrender', loadSeals, me, {single: true});

        me.callParent(arguments);
    }
});
