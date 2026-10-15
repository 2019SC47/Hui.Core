/**
 * 举报治理：对齐 Core `ReportAdminController`。列表是服务端分页，过滤只有 targetType / status / reporterUserId
 * 三项（Core 没有关键字入参，所以查询条不放关键字）；处理走 `PUT {id}/handle`，只能落 1（已处理）或 2（不予处理），
 * 且服务端只改待处理行，重复提交会被「举报不存在或已处理。」挡住。
 */
Ext.define('Hui.view.sys.Report', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-report',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.util.UserNames',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this;

        //#region 口径字典
        // targetType 由上报方自定（Core 只做 Trim + 转小写），这里是各客户端实际用到的取值
        var targetTypes = [
                { value: 'blog', text: '博客文章' },
                { value: 'forum', text: '论坛主题' },
                { value: 'space', text: '社区动态' },
                { value: 'dynamic', text: '好友动态' },
                { value: 'video', text: '视频' }
            ],
            // ReportStatuses：Pending 0 / Resolved 1 / Rejected 2
            statusText = { 0: '待处理', 1: '已处理', 2: '不予处理' };
        //#endregion

        //#region 查询控件
        var S_TargetType = Ext.create('Ext.form.field.ComboBox', {
                width: 140,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部对象' }].concat(targetTypes)
                },
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部状态' }, { value: 0, text: '待处理' },
                        { value: 1, text: '已处理' }, { value: 2, text: '不予处理' }]
                },
                value: 0
            }),
            S_Reporter = Hui.util.UserNames.combo({
                emptyText: '按举报人过滤',
                width: 170
            });

        function GetSearch() {
            return {
                targetType: S_TargetType.getValue() || '',
                status: S_Status.getValue() === undefined ? '' : S_Status.getValue(),
                reporterUserId: S_Reporter.getValue() || ''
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
            fields: ['id', 'reporterUserId', 'targetType', 'targetId', 'reason', 'status',
                'result', 'handledBy', 'handledAt', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/reports'),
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

        function typeText(value) {
            var found = Ext.Array.findBy(targetTypes, function (item) {
                return item.value === value;
            });
            return found ? found.text : Ext.String.htmlEncode(value || '—');
        }

        function dateText(value) {
            return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid', allowColumnPermission: true }],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '选条件后点"查询"加载举报单',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '举报时间',
                dataIndex: 'createdAt',
                width: 140,
                renderer: dateText
            }, {
                text: '对象类型',
                dataIndex: 'targetType',
                width: 100,
                renderer: typeText
            }, {
                text: '举报理由',
                dataIndex: 'reason',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '举报人',
                dataIndex: 'reporterUserId',
                width: 110,
                renderer: function (value) {
                    return Ext.String.htmlEncode(Hui.util.UserNames.text(value));
                }
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 0 ? 'hui-tag-warn' : value === 1 ? 'hui-tag-ok' : 'hui-tag-off') +
                        '">' + statusText[value] + '</span>';
                }
            }, {
                text: '处理结果',
                dataIndex: 'result',
                width: 200,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '处理人',
                dataIndex: 'handledBy',
                width: 100,
                renderer: function (value) {
                    return Ext.String.htmlEncode(Hui.util.UserNames.text(value));
                }
            }, {
                text: '处理时间',
                dataIndex: 'handledAt',
                width: 140,
                renderer: dateText
            }, {
                text: '对象 ID',
                dataIndex: 'targetId',
                width: 150,
                renderer: function (value) {
                    return '<span class="hui-state-text">' + Ext.String.htmlEncode(value) + '</span>';
                }
            }, {
                text: '操作',
                width: 64,
                menuDisabled: true,
                renderer: function (value, meta, record) {
                    // 服务端只允许处理待处理行，已处理的不再给出入口
                    return record.get('status') === 0 ? '<a class="hui-link" data-act="handle">处理</a>' : '—';
                }
            }],
            bbar: { xtype: 'hui-paging' }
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
            S_TargetType.setValue('');
            S_Status.setValue(0);
            S_Reporter.setValue('');
            Search();
        }

        function openHandler(record) {
            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    defaults: {
                        anchor: '100%',
                        labelWidth: 72,
                        msgTarget: 'under'
                    },
                    items: [{
                        xtype: 'displayfield',
                        fieldLabel: '举报对象',
                        hideLabel: false,
                        value: typeText(record.get('targetType')) + '　' +
                            Ext.String.htmlEncode(record.get('targetId'))
                    }, {
                        xtype: 'displayfield',
                        fieldLabel: '举报理由',
                        value: Ext.String.htmlEncode(record.get('reason'))
                    }, {
                        xtype: 'radiogroup',
                        fieldLabel: '处理结论',
                        columns: 2,
                        allowBlank: false,
                        items: [{
                            boxLabel: '已处理',
                            name: 'status',
                            inputValue: 1,
                            checked: true
                        }, {
                            boxLabel: '不予处理',
                            name: 'status',
                            inputValue: 2
                        }]
                    }, {
                        xtype: 'textareafield',
                        name: 'result',
                        fieldLabel: '结果说明',
                        emptyText: '写清做了什么处置，或为什么不处理',
                        maxLength: 500,
                        height: 76
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '处理举报 · ' + dateText(record.get('createdAt')),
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
                    text: '提交',
                    handler: function (button) {
                        var values = form.getForm().getValues();

                        button.setDisabled(true).setText('提交中...');
                        Hui.util.Api.request({
                            url: 'admin/system/reports/' + record.get('id') + '/handle',
                            method: 'PUT',
                            data: {
                                status: Number(values.status),
                                result: values.result || null
                            }
                        }).then(function () {
                            Ext.toast('举报已处理');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('提交');
                            Ext.toast(error.title || '处理失败 (' + error.status + ')');
                        });
                    }
                }]
            });
            win.show();
        }

        // 操作列是文字链接，按 data-act 分派
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'handle') {
                openHandler(record);
            }
        });
        //#endregion

        //#region 工具条与主面板
        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_TargetType, S_Status, S_Reporter, Ext.create('Ext.button.Button', {
                text: '查询',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: Search
            }), Ext.create('Ext.button.Button', {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: Reset
            })]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);

        me.on('afterrender', function () {
            Hui.util.UserNames.fillCombo(S_Reporter);
            Hui.util.UserNames.load(function () {
                m_grid.getView().refresh();
            });
        }, me, { single: true });
    }
});
