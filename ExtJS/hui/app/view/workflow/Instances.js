Ext.define('Hui.view.workflow.Instances', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.workflow-instances',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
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
            pageSize: 20,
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
                    showLoadError(Hui.util.Api.buildError(operation.getResponse()));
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
                tooltip: 'title'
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
                text: '操作', width: 90, menuDisabled: true,
                renderer: function (value, meta, record) {
                    if (record.get('status') !== 'running') {
                        return '<span class="hui-cell-sub">—</span>';
                    }
                    return '<a class="hui-link" data-act="terminate">终止</a>';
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

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'terminate') {
                Terminate(record);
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
