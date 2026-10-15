Ext.define('Hui.view.workflow.Todo', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.workflow-todo',

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    border: false,
    bodyBorder: false,
    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            ACTION = {
                claim: 'workitem.claim',
                release: 'workitem.release',
                workflowOpen: 'workflow.task.open',
                workflowApprove: 'workflow.approve',
                workflowReject: 'workflow.reject',
                oaComplete: 'oa.task.complete',
                erpPurchaseRequestOpen: 'erp.purchase.request.open'
            },
            supportedActions = {};

        Ext.Object.each(ACTION, function (name, code) {
            supportedActions[code] = true;
        });

        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '标题 / 单号 / 上下文',
                selectOnFocus: true
            }),
            S_Kind = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                value: '',
                store: {
                    fields: ['value', 'text'],
                    data: [
                        {value: '', text: '全部类型'},
                        {value: 'approval', text: '审批'},
                        {value: 'task', text: '任务'},
                        {value: 'confirmation', text: '确认'}
                    ]
                }
            }),
            S_ClaimState = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                value: '',
                store: {
                    fields: ['value', 'text'],
                    data: [
                        {value: '', text: '全部领取状态'},
                        {value: 'unclaimed', text: '待领取'},
                        {value: 'mine', text: '我已领取'}
                    ]
                }
            });

        function getSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                kind: S_Kind.getValue() || '',
                claimState: S_ClaimState.getValue() || ''
            };
        }

        function actionsOf(record) {
            return record.get('actions') || [];
        }

        function isSupported(code) {
            return !!supportedActions[code];
        }

        function supportsPostClaimAction(record) {
            return Ext.Array.some(actionsOf(record), function (action) {
                return action.requiresClaim &&
                    action.eligible !== false &&
                    action.code !== ACTION.claim &&
                    action.code !== ACTION.release &&
                    isSupported(action.code);
            });
        }

        function primaryActionOf(record) {
            var actions = actionsOf(record),
                primary = Ext.Array.findBy(actions, function (action) {
                    return action.enabled && action.isPrimary && isSupported(action.code);
                });

            if (primary && primary.code === ACTION.claim && !supportsPostClaimAction(record)) {
                return null;
            }
            return primary || Ext.Array.findBy(actions, function (action) {
                return action.enabled && action.code !== ACTION.release && isSupported(action.code);
            });
        }

        function actionOf(record, code) {
            return Ext.Array.findBy(actionsOf(record), function (action) {
                return action.enabled && action.code === code;
            });
        }

        function encode(value) {
            return Ext.String.htmlEncode(value == null ? '' : String(value));
        }

        function renderPriority(value, meta, record) {
            var text = value === 'urgent' ? '紧急' : value === 'high' ? '高' : value === 'low' ? '低' : '普通',
                cls = value === 'urgent' ? 'hui-tag-warn' : value === 'high' ? 'hui-tag-ok' : '';

            if (record.get('isOverdue')) {
                text += ' · 逾期';
                cls = 'hui-tag-warn';
            }
            return '<span class="hui-tag ' + cls + '">' + encode(text) + '</span>';
        }

        function renderAssignment(value, meta, record) {
            if (record.get('canClaim')) {
                return '<span class="hui-tag hui-tag-warn">待领取</span>';
            }
            if (record.get('claimedByMe')) {
                return '<span class="hui-tag hui-tag-ok">我已领取</span>';
            }
            return encode(record.get('actionLabel') || '待处理');
        }

        function renderActions(value, meta, record) {
            var primary = primaryActionOf(record),
                release = actionOf(record, ACTION.release),
                parts = [];

            if (primary) {
                parts.push('<a class="hui-link" data-work-action="' + encode(primary.code) + '">' +
                    encode(primary.label) + '</a>');
            }
            if (release) {
                parts.push('<a class="hui-link" data-work-action="' + encode(release.code) + '">' +
                    encode(release.label) + '</a>');
            }
            if (!parts.length) {
                return '<span class="hui-muted">当前客户端暂无可用动作</span>';
            }
            return parts.join('&nbsp;&nbsp;');
        }

        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            margin: '0 0 12',
            listeners: {
                element: 'el',
                click: function (event, target) {
                    if (target && target.getAttribute('data-action') === 'retry') {
                        event.preventDefault();
                        store.loadPage(1);
                    }
                }
            }
        });

        function showLoadError(error) {
            loadErrorCmp.setHtml('<i class="x-fa fa-triangle-exclamation"></i>' +
                encode(error.title || '待办加载失败 (' + error.status + ')') +
                '<a class="hui-link" href="#" data-action="retry">重试</a>');
            loadErrorCmp.show();
        }

        var store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: [
                'id', 'source', 'sourceItemId', 'kind', 'businessSystemCode', 'requiredPermissionCode',
                'bizType', 'bizId', 'contextType', 'contextId', 'contextCode', 'contextName', 'title',
                'summary', 'actionLabel', 'actions', 'priority', 'revision', 'assignmentType', 'handleMode',
                'isClaimed', 'claimedByMe', 'canClaim', 'canRelease', 'claimedAt', 'dueAt', 'createdAt', 'isOverdue'
            ],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('work-items/pending'),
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
                beforeload: function (currentStore) {
                    Ext.apply(currentStore.proxy.extraParams, getSearch());
                },
                load: function (currentStore, records, successful, operation) {
                    if (successful) {
                        loadErrorCmp.hide();
                    } else {
                        showLoadError(Hui.util.Api.buildError(operation));
                    }
                }
            }
        });

        function reload() {
            store.loadPage(1);
        }

        function fireChanged() {
            Ext.GlobalEvents.fireEvent('workitemschanged');
        }

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var random = Math.random() * 16 | 0,
                    value = ch === 'x' ? random : (random & 0x3 | 0x8);
                return value.toString(16);
            });
        }

        function runClaim(record) {
            return Hui.util.Api.request({
                url: 'work-items/' + encodeURIComponent(record.get('id')) + '/claim',
                method: 'POST'
            }).then(function () {
                Ext.toast('待办已领取');
                reload();
                fireChanged();
            });
        }

        function runRelease(record) {
            Ext.Msg.confirm('释放待办', '释放“' + encode(record.get('title')) + '”后会回到公共待办池，确认继续吗？', function (button) {
                if (button !== 'yes') {
                    return;
                }
                Hui.util.Api.request({
                    url: 'work-items/' + encodeURIComponent(record.get('id')) + '/release',
                    method: 'POST'
                }).then(function () {
                    Ext.toast('待办已释放');
                    reload();
                    fireChanged();
                }).catch(showActionError);
            });
        }

        function showActionError(error) {
            Ext.toast(error.title || '操作失败 (' + error.status + ')');
        }

        function runOaComplete(record) {
            Ext.Msg.confirm('完成任务', '确认完成“' + encode(record.get('title')) + '”吗？', function (button) {
                var contextId = record.get('contextId'),
                    revision = record.get('revision');

                if (button !== 'yes') {
                    return;
                }
                if (!contextId || revision === null || revision === undefined) {
                    Ext.toast('当前待办缺少完成任务所需上下文');
                    return;
                }
                Hui.util.Api.request({
                    url: 'oa/projects/' + encodeURIComponent(contextId) + '/tasks/' +
                        encodeURIComponent(record.get('sourceItemId')) + '/complete',
                    method: 'POST',
                    data: {commandId: newGuid(), expectedRevision: revision}
                }).then(function () {
                    Ext.toast('任务已完成');
                    reload();
                    fireChanged();
                }).catch(showActionError);
            });
        }

        function openWorkflow(record) {
            var commentField = Ext.create('Ext.form.field.TextArea', {
                    fieldLabel: '审批意见',
                    labelAlign: 'top',
                    grow: true,
                    anchor: '100%',
                    emptyText: '可填写审批意见'
                }),
                win;

            function handle(action) {
                var url = 'workflow/tasks/' + encodeURIComponent(record.get('sourceItemId')) + '/' + action,
                    label = action === 'approve' ? '同意' : '驳回';

                win.setLoading(true);
                Hui.util.Api.request({
                    url: url,
                    method: 'POST',
                    data: {comment: commentField.getValue() || null}
                }).then(function () {
                    win.close();
                    Ext.toast(label + '成功');
                    reload();
                    fireChanged();
                }).catch(function (error) {
                    win.setLoading(false);
                    showActionError(error);
                });
            }

            win = Ext.create('Ext.window.Window', {
                title: '办理审批 · ' + (record.get('contextCode') || record.get('title')),
                width: 520,
                modal: true,
                layout: 'fit',
                bodyPadding: 14,
                items: [{
                    xtype: 'form',
                    border: false,
                    items: [{
                        xtype: 'displayfield',
                        fieldLabel: '标题',
                        value: record.get('title')
                    }, {
                        xtype: 'displayfield',
                        fieldLabel: '摘要',
                        value: record.get('summary') || '—'
                    }, commentField]
                }],
                buttons: [{
                    text: '关闭',
                    handler: function () { win.close(); }
                }, {
                    text: '驳回',
                    ui: 'default',
                    handler: function () { handle('reject'); }
                }, {
                    text: '同意',
                    ui: 'default',
                    handler: function () { handle('approve'); }
                }]
            });
            win.show();
        }

        var actionHandlers = {};
        actionHandlers[ACTION.claim] = runClaim;
        actionHandlers[ACTION.release] = runRelease;
        actionHandlers[ACTION.workflowOpen] = openWorkflow;
        actionHandlers[ACTION.oaComplete] = runOaComplete;
        actionHandlers[ACTION.erpPurchaseRequestOpen] = function (record) {
            Ext.GlobalEvents.fireEvent('workitembusinessopen', ACTION.erpPurchaseRequestOpen, record.getData());
        };

        function execute(record, code) {
            var handler = actionHandlers[code];

            if (!handler) {
                Ext.toast('当前客户端暂不支持这个待办动作');
                return;
            }
            var result = handler(record);
            if (result && result.catch) {
                result.catch(showActionError);
            }
        }

        var grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-grid',
            border: false,
            flex: 1,
            store: store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '当前没有需要处理的待办',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '优先级',
                dataIndex: 'priority',
                width: 92,
                align: 'center',
                renderer: renderPriority
            }, {
                text: '单号 / 上下文',
                dataIndex: 'contextCode',
                width: 170,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    return encode(value || record.get('contextName') || record.get('bizId'));
                })
            }, {
                text: '待办标题',
                dataIndex: 'title',
                minWidth: 240,
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value) { return encode(value); })
            }, {
                text: '系统',
                dataIndex: 'businessSystemCode',
                width: 90,
                align: 'center',
                renderer: function (value) { return encode((value || '').toUpperCase()); }
            }, {
                text: '当前状态',
                dataIndex: 'actionLabel',
                width: 120,
                align: 'center',
                renderer: renderAssignment
            }, {
                text: '截止时间',
                dataIndex: 'dueAt',
                width: 150,
                renderer: function (value) {
                    var date = value ? new Date(value) : null;
                    return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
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
                text: '操作',
                width: 150,
                menuDisabled: true,
                renderer: renderActions
            }],
            bbar: {xtype: 'hui-paging'}
        });

        grid.on('cellclick', function (currentGrid, cell, colIndex, record, row, rowIndex, event) {
            var target = event.getTarget('[data-work-action]', 10),
                code;

            if (!target) {
                return;
            }
            code = target.getAttribute('data-work-action');
            execute(record, code);
        });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            padding: '4 6',
            items: [S_Keyword, S_Kind, S_ClaimState, {
                text: '查询',
                iconCls: 'x-fa fa-search',
                handler: reload
            }, {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                handler: function () {
                    S_Keyword.reset();
                    S_Kind.setValue('');
                    S_ClaimState.setValue('');
                    reload();
                }
            }, '->', {
                text: '刷新',
                iconCls: 'x-fa fa-refresh',
                handler: reload
            }]
        }, loadErrorCmp, grid];

        me.callParent(arguments);
        me.on('afterrender', reload, me, {single: true});
        me.reloadWorkItems = reload;
    }
});
