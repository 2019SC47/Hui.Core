Ext.define('Hui.view.workflow.Instances', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.workflow-instances',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 流程实例监控（V2 WorkflowInstanceMonitorView）：只读列表 + 「终止」。
    // 字段与 Core 的 WorkflowInstanceMonitorView / WorkflowInstanceMonitorQuery 逐条对齐。
    // Core 本批只暴露 terminate（且仅 running 可点），suspend/resume/reassign/retry/correct 无端点 → 不出按钮。
    initComponent: function () {
        var me = this,
            STATUS_TEXT = {
                running: '处理中', approved: '已通过', rejected: '已驳回',
                cancelled: '已取消', terminated: '已终止'
            },
            STATUS_TAG = {
                running: 'hui-tag-warn', approved: 'hui-tag-ok',
                rejected: 'hui-tag-off', cancelled: 'hui-tag-off', terminated: 'hui-tag-off'
            },
            APPROVAL_MODE_TEXT = {any: '或签', all: '会签'},
            HANDLER_STATUS_TEXT = {pending: '待办', approved: '已通过', rejected: '已驳回', cancelled: '已取消'},
            BIZ_SYSTEMS = ['platform', 'community', 'mall', 'oa', 'erp', 'mes', 'school'];

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '实例号 / 标题 / 业务号',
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
                    data: [{value: '', text: '全部状态'}].concat(Ext.Object.getKeys(STATUS_TEXT).map(function (k) {
                        return {value: k, text: STATUS_TEXT[k]};
                    }))
                },
                value: ''
            }),
            S_BizType = Ext.create('Hui.component.ClearText', {
                width: 180,
                emptyText: '业务类型 bizType'
            }),
            S_BizSystem = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: true,
                forceSelection: false,
                queryMode: 'local',
                displayField: 'value',
                valueField: 'value',
                emptyText: '业务系统',
                store: Ext.Array.map(BIZ_SYSTEMS, function (code) {
                    return {value: code};
                })
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                status: S_Status.getValue() || '',
                bizType: (S_BizType.getValue() || '').trim(),
                businessSystemCode: S_BizSystem.getValue() || ''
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
            fields: ['id', 'instanceNo', 'title', 'status', 'businessSystemCode', 'bizType', 'bizId',
                'startedAt', 'completedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/workflow/instances'),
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

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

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
                text: '实例号',
                dataIndex: 'instanceNo',
                width: 130
            }, {
                text: '标题',
                dataIndex: 'title',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '业务系统',
                dataIndex: 'businessSystemCode',
                width: 90
            }, {
                text: '业务类型',
                dataIndex: 'bizType',
                width: 180
            }, {
                text: '业务号',
                dataIndex: 'bizId',
                width: 130,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (STATUS_TAG[value] || 'hui-tag-off') + '">' +
                        Ext.String.htmlEncode(STATUS_TEXT[value] || value) + '</span>';
                }
            }, {
                text: '发起时间',
                dataIndex: 'startedAt',
                width: 140,
                renderer: formatTime
            }, {
                text: '结束时间',
                dataIndex: 'completedAt',
                width: 140,
                renderer: formatTime
            }, {
                text: '操作', width: 110, menuDisabled: true,
                renderer: function (value, meta, record) {
                    var html = '<a class="hui-link" data-act="detail">详情</a>';
                    if (record.get('status') === 'running') {
                        html += '<span class="hui-col-sep">|</span><a class="hui-link" data-act="terminate">终止</a>';
                    }
                    return html;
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
        }

        function Reset() {
            S_Keyword.reset();
            S_Status.reset();
            S_BizType.reset();
            S_BizSystem.reset();
            Search();
        }

        // Core 终止端点收可选 comment，用带输入的确认框；仅 running 行出「终止」
        function Terminate(record) {
            Ext.Msg.prompt('终止流程实例',
                '确定终止「' + Ext.String.htmlEncode(record.get('title')) + '」？终止说明（可选）：',
                function (choice, text) {
                    if (choice !== 'ok') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/workflow/instances/' + record.get('id') + '/terminate',
                        method: 'POST',
                        data: {comment: (text || '').trim()}
                    }).then(function () {
                        Ext.toast('已终止');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '终止失败 (' + error.status + ')');
                    });
                });
        }

        // 实例详情（V2 WorkflowInstanceView）+ 时间线（List<WorkflowTimelineItem>）。
        // 状态中文、事件描述、操作人姓名与意见都由服务端解析下发，页面只展示不重算；管理员可看任意实例。
        function headerRow(label, value) {
            return '<td style="padding:4px 10px;color:#666;white-space:nowrap;text-align:right;">' + label + '</td>' +
                '<td style="padding:4px 10px;color:#222;">' + value + '</td>';
        }

        function OpenDetail(record) {
            var id = record.get('id');
            Promise.all([
                Hui.util.Api.request({url: 'admin/workflow/instances/' + id, method: 'GET'}),
                Hui.util.Api.request({url: 'admin/workflow/instances/' + id + '/timeline', method: 'GET'})
            ]).then(function (res) {
                var view = res[0] || {}, events = res[1] || [];
                var headerHtml = '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
                    '<tr>' + headerRow('实例号', Ext.String.htmlEncode(view.instanceNo || '')) +
                    headerRow('状态', '<span class="hui-tag ' + (STATUS_TAG[view.status] || 'hui-tag-off') + '">' +
                        Ext.String.htmlEncode(STATUS_TEXT[view.status] || view.status) + '</span>') +
                    headerRow('发起人', Ext.String.htmlEncode(view.starterName || '—')) + '</tr>' +
                    '<tr>' + headerRow('标题', Ext.String.htmlEncode(view.title || '')) +
                    headerRow('业务系统', Ext.String.htmlEncode(view.businessSystemCode || '—')) +
                    headerRow('业务类型', Ext.String.htmlEncode(view.bizType || '—')) + '</tr>' +
                    '<tr>' + headerRow('业务号', Ext.String.htmlEncode(view.bizId || '—')) +
                    headerRow('发起时间', formatTime(view.startedAt)) +
                    headerRow('结束时间', formatTime(view.completedAt)) + '</tr>' +
                    '</table>';

                var timelineStore = Ext.create('Ext.data.Store', {
                    fields: ['sequence', 'eventType', 'nodeKey', 'operatorName', 'description', 'comment', 'occurredAt'],
                    data: events
                });
                var tasksStore = Ext.create('Ext.data.Store', {
                    fields: ['id', 'taskName', 'approvalMode', 'status', 'createdAt', 'completedAt', 'actors'],
                    data: view.tasks || []
                });

                Ext.create('Ext.window.Window', {
                    title: '流程实例详情',
                    modal: true,
                    closable: true,
                    width: 760,
                    height: 460,
                    layout: {type: 'vbox', align: 'stretch'},
                    items: [{
                        xtype: 'component',
                        style: 'padding:10px 8px;',
                        html: headerHtml
                    }, {
                        xtype: 'tabpanel',
                        flex: 1,
                        border: false,
                        margin: '0 8px 8px',
                        items: [{
                            title: '流程时间线',
                            layout: 'fit',
                            items: [{
                                xtype: 'gridpanel',
                                cls: 'hui-erp-grid',
                                border: false,
                                hideHeaders: false,
                                store: timelineStore,
                                columns: [{
                                    text: '序', dataIndex: 'sequence', width: 45, align: 'right'
                                }, {
                                    text: '时间', dataIndex: 'occurredAt', width: 140, renderer: formatTime
                                }, {
                                    text: '事件', dataIndex: 'description', flex: 1,
                                    renderer: Hui.util.GridCrud.qtipOf(function (v) { return Ext.String.htmlEncode(v || ''); })
                                }, {
                                    text: '操作人', dataIndex: 'operatorName', width: 90,
                                    renderer: Hui.util.GridCrud.qtipOf(function (v) { return v ? Ext.String.htmlEncode(v) : '—'; })
                                }, {
                                    text: '意见', dataIndex: 'comment', width: 180,
                                    renderer: Hui.util.GridCrud.qtipOf(function (v) { return v ? Ext.String.htmlEncode(v) : ''; })
                                }]
                            }]
                        }, {
                            title: '审批节点',
                            layout: 'fit',
                            items: [{
                                xtype: 'gridpanel',
                                cls: 'hui-erp-grid',
                                border: false,
                                store: tasksStore,
                                columns: [{
                                    text: '节点', dataIndex: 'taskName', flex: 1,
                                    renderer: Hui.util.GridCrud.qtipOf(function (v) { return Ext.String.htmlEncode(v || ''); })
                                }, {
                                    text: '模式', dataIndex: 'approvalMode', width: 70, align: 'center',
                                    renderer: function (v) { return APPROVAL_MODE_TEXT[v] || v || '—'; }
                                }, {
                                    text: '状态', dataIndex: 'status', width: 80, align: 'center',
                                    renderer: function (v) { return HANDLER_STATUS_TEXT[v] || v || '—'; }
                                }, {
                                    text: '办理人', dataIndex: 'actors', width: 220,
                                    renderer: function (actors) {
                                        if (!actors || !actors.length) {
                                            return '—';
                                        }
                                        return Ext.Array.map(actors, function (a) {
                                            return Ext.String.htmlEncode(a.userName || '') +
                                                '(' + (HANDLER_STATUS_TEXT[a.status] || a.status) +
                                                (a.comment ? '：' + Ext.String.htmlEncode(a.comment) : '') + ')';
                                        }).join('<br/>');
                                    }
                                }]
                            }]
                        }]
                    }]
                }).show();
            }).catch(function (error) {
                Ext.toast(error.title || '加载详情失败 (' + error.status + ')');
            });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'terminate') {
                Terminate(record);
            } else if (target.getAttribute('data-act') === 'detail') {
                OpenDetail(record);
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
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Status, S_BizType, S_BizSystem, searchBtn, resetBtn]
        }, loadErrorCmp, {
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
