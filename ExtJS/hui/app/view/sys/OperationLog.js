/**
 * 操作日志：Core 的 operation-logs 只读，服务端分页
 * （pageIndex/pageSize + orgId/method/success/keyword/startAt/endAt）。
 * 页面范式照本项目 `sys/LoginLog.js`：查询条 + 表格卡，不提供新增与行内编辑，首屏不自动加载。
 */
Ext.define('Hui.view.sys.OperationLog', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-operationlog',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.form.field.Date'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            orgs = [];

        //#region 查询控件
        var S_Org = Ext.create('Ext.form.field.ComboBox', {
                width: 190,
                emptyText: '全部组织',
                editable: false,
                queryMode: 'local',
                displayField: 'name',
                valueField: 'id',
                store: { fields: ['id', 'name'] }
            }),
            S_Method = Ext.create('Ext.form.field.ComboBox', {
                width: 100,
                editable: false,
                queryMode: 'local',
                displayField: 'value',
                valueField: 'value',
                store: {
                    fields: ['value'],
                    data: [{ value: '' }, { value: 'GET' }, { value: 'POST' }, { value: 'PUT' }, { value: 'DELETE' }]
                },
                value: ''
            }),
            S_Success = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部结果' }, { value: 'true', text: '成功' }, { value: 'false', text: '失败' }]
                },
                value: ''
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '路径 / IP / TraceId',
                selectOnFocus: true
            }),
            S_StartAt = Ext.create('Ext.form.field.Date', {
                width: 138,
                format: 'Y-m-d',
                emptyText: '起始日期'
            }),
            S_EndAt = Ext.create('Ext.form.field.Date', {
                width: 138,
                format: 'Y-m-d',
                emptyText: '结束日期'
            });

        // 日期字段选的是当天零点，结束日期要覆盖到当日末尾，否则查不到当天的操作
        function rangeValue(field, isEnd) {
            var value = field.getValue();

            if (!value) {
                return '';
            }
            return (isEnd ? new Date(value.getTime() + 86399999) : value).toISOString();
        }

        function GetSearch() {
            return {
                orgId: S_Org.getValue() || '',
                method: S_Method.getValue() || '',
                success: S_Success.getValue() || '',
                keyword: (S_Keyword.getValue() || '').trim(),
                startAt: rangeValue(S_StartAt, false),
                endAt: rangeValue(S_EndAt, true)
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
        // 服务端分页只认 pageIndex/pageSize，不支持客户端排序，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'userId', 'employeeId', 'orgId', 'method', 'path', 'statusCode',
                'success', 'durationMs', 'ip', 'userAgent', 'traceId', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/operation-logs'),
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
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '时间',
                dataIndex: 'createdAt',
                width: 158,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i:s') : '—';
                }
            }, {
                text: '方法',
                dataIndex: 'method',
                width: 76,
                renderer: function (value) {
                    return '<span class="hui-cell-sub">' + Ext.String.htmlEncode(value || '') + '</span>';
                }
            }, {
                text: '路径',
                dataIndex: 'path',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return Ext.String.htmlEncode(value || '');
                })
            }, {
                text: '状态',
                dataIndex: 'statusCode',
                width: 70,
                align: 'right'
            }, {
                text: '结果',
                dataIndex: 'success',
                width: 76,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">成功' : 'hui-tag-off">失败') + '</span>';
                }
            }, {
                text: '耗时',
                dataIndex: 'durationMs',
                width: 84,
                align: 'right',
                renderer: function (value) {
                    return (value === null || value === undefined ? '—' : value + ' ms');
                }
            }, {
                text: '来源 IP',
                dataIndex: 'ip',
                width: 128
            }, {
                text: 'TraceId',
                dataIndex: 'traceId',
                width: 110,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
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
            S_Org.reset();
            S_Method.reset();
            S_Success.reset();
            S_Keyword.reset();
            S_StartAt.reset();
            S_EndAt.reset();
            Search();
        }

        function loadOrgs() {
            return Hui.util.Api.request({
                url: 'admin/system/orgs',
                method: 'GET'
            }).then(function (list) {
                orgs = list || [];
                S_Org.getStore().setData(Ext.Array.map(orgs, function (org) {
                    return { id: org.id, name: org.name };
                }));
            });
        }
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
            items: [S_Org, S_Method, S_Success, S_Keyword, S_StartAt, S_EndAt, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!orgs.length) {
                loadOrgs().catch(function (error) {
                    Ext.toast(error.title || '组织列表加载失败 (' + error.status + ')');
                });
            }
        });
    }
});
