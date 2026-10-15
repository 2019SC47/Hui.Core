Ext.define('Hui.view.oa.Requests', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-requests',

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

    // OA 申请只读查询（admin/oa/leaves|trips|expenses，business_system=oa）。三页签，走同一 OaRequestAdminQuery。
    // status 0草稿/1待审/2通过/3驳回/4撤销（OaRequestStatuses）。后端仅列表、无详情/处置端点，故纯只读、无操作列。
    initComponent: function () {
        var me = this,
            STATUS_TEXT = {0: '草稿', 1: '待审', 2: '通过', 3: '驳回', 4: '撤销'},
            STATUS_TAG = {0: 'hui-tag-off', 1: 'hui-tag-warn', 2: 'hui-tag-ok', 3: 'hui-tag-off', 4: 'hui-tag-off'},
            LEAVE_TYPE_TEXT = {ANNUAL: '年假', SICK: '病假', PERSONAL: '事假', MARRIAGE: '婚假', MATERNITY: '产假', OTHER: '其他'};

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        function dateOnly(value) {
            return value ? value.slice(0, 10) : '—';
        }

        function statusRenderer(value) {
            return '<span class="hui-tag ' + (STATUS_TAG[value] || 'hui-tag-off') + '">' +
                (STATUS_TEXT[value] || value) + '</span>';
        }

        // 生成一个签页：查询卡(关键字/状态/申请起·止) + 分页表格。columns 由调用方给（类型不同列不同）。
        function buildTab(cfg) {
            var S_Keyword = Ext.create('Hui.component.ClearText', {
                    width: 220,
                    emptyText: cfg.keywordHint,
                    selectOnFocus: true
                }),
                S_Status = Ext.create('Ext.form.field.ComboBox', {
                    width: 100,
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
                S_From = Ext.create('Ext.form.field.Date', {width: 130, format: 'Y-m-d', submitFormat: 'Y-m-d', emptyText: '申请起'}),
                S_To = Ext.create('Ext.form.field.Date', {width: 130, format: 'Y-m-d', submitFormat: 'Y-m-d', emptyText: '申请止'});

            function getQuery() {
                return {
                    keyword: (S_Keyword.getValue() || '').trim(),
                    status: S_Status.getValue() === undefined ? '' : S_Status.getValue(),
                    from: S_From.getValue() ? Ext.Date.format(S_From.getValue(), 'Y-m-d') : '',
                    to: S_To.getValue() ? Ext.Date.format(S_To.getValue(), 'Y-m-d') : ''
                };
            }

            var store = Ext.create('Ext.data.JsonStore', {
                pageSize: 100,
                fields: cfg.fields,
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl('admin/oa/' + cfg.kind),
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
                    beforeload: function (s) {
                        Ext.apply(s.proxy.extraParams, getQuery());
                    }
                }
            });

            function doSearch() {
                store.loadPage(1);
            }

            return {
                title: cfg.title,
                layout: {type: 'vbox', align: 'stretch'},
                items: [{
                    xtype: 'toolbar',
                    cls: 'hui-query-bar',
                    margin: 0,
                    padding: '4 6',
                    items: [S_Keyword, S_Status, S_From, S_To, {
                        text: '查询',
                        iconCls: 'x-fa fa-search',
                        ui: 'default-toolbar',
                        handler: doSearch
                    }, {
                        text: '重置',
                        iconCls: 'x-fa fa-undo',
                        ui: 'default-toolbar',
                        handler: function () {
                            S_Keyword.reset();
                            S_Status.reset();
                            S_From.reset();
                            S_To.reset();
                            doSearch();
                        }
                    }]
                }, {
                    xtype: 'panel',
                    cls: 'hui-grid-card',
                    border: false,
                    flex: 1,
                    layout: 'fit',
                    items: [{
                        xtype: 'gridpanel',
                        cls: 'hui-erp-grid',
                        border: false,
                        sortableColumns: false,
                        store: store,
                        viewConfig: {
                            deferEmptyText: false,
                            emptyText: '填写条件后点"查询"加载数据',
                            stripeRows: true,
                            enableTextSelection: true
                        },
                        columns: cfg.columns,
                        bbar: {xtype: 'hui-paging'}
                    }]
                }]
            };
        }

        var commonTail = [{
            text: '状态', dataIndex: 'status', width: 90, align: 'center', renderer: statusRenderer
        }, {
            text: '申请时间', dataIndex: 'createdAt', width: 150, renderer: formatTime
        }];

        me.items = [{
            xtype: 'tabpanel',
            flex: 1,
            border: false,
            margin: '4 0 0',
            defaults: {border: false},
            items: [
                buildTab({
                    kind: 'leaves', title: '请假', keywordHint: '单号 / 原因 / 申请人',
                    fields: ['id', 'requestNo', 'applicantName', 'leaveType', 'startAt', 'endAt', 'durationHours', 'reason', 'status', 'createdAt'],
                    columns: [{text: '单号', dataIndex: 'requestNo', width: 130}, {
                        text: '申请人', dataIndex: 'applicantName', width: 120,
                        renderer: Hui.util.GridCrud.qtipOf(function (v) { return Ext.String.htmlEncode(v || ''); })
                    }, {
                        text: '假别', dataIndex: 'leaveType', width: 80,
                        renderer: function (v) { return LEAVE_TYPE_TEXT[v] || Ext.String.htmlEncode(v || '—'); }
                    }, {text: '起', dataIndex: 'startAt', width: 110, renderer: dateOnly}, {
                        text: '止', dataIndex: 'endAt', width: 110, renderer: dateOnly
                    }, {text: '时长(h)', dataIndex: 'durationHours', width: 80, align: 'center'}, {
                        text: '事由', dataIndex: 'reason', flex: 1,
                        renderer: Hui.util.GridCrud.qtipOf(function (v) { return Ext.String.htmlEncode(v || ''); })
                    }].concat(commonTail)
                }),
                buildTab({
                    kind: 'trips', title: '出差', keywordHint: '单号 / 事由 / 目的地 / 申请人',
                    fields: ['id', 'requestNo', 'applicantName', 'destination', 'startAt', 'endAt', 'estimatedAmount', 'reason', 'status', 'createdAt'],
                    columns: [{text: '单号', dataIndex: 'requestNo', width: 130}, {
                        text: '申请人', dataIndex: 'applicantName', width: 120,
                        renderer: Hui.util.GridCrud.qtipOf(function (v) { return Ext.String.htmlEncode(v || ''); })
                    }, {
                        text: '目的地', dataIndex: 'destination', width: 120,
                        renderer: function (v) { return Ext.String.htmlEncode(v || '—'); }
                    }, {text: '起', dataIndex: 'startAt', width: 110, renderer: dateOnly}, {
                        text: '止', dataIndex: 'endAt', width: 110, renderer: dateOnly
                    }, {
                        text: '预估金额', dataIndex: 'estimatedAmount', width: 100, align: 'right',
                        renderer: function (v) { return (v === null || v === undefined || v === '') ? '—' : Number(v).toFixed(2); }
                    }, {
                        text: '事由', dataIndex: 'reason', flex: 1,
                        renderer: Hui.util.GridCrud.qtipOf(function (v) { return Ext.String.htmlEncode(v || ''); })
                    }].concat(commonTail)
                }),
                buildTab({
                    kind: 'expenses', title: '报销', keywordHint: '单号 / 事由 / 申请人',
                    fields: ['id', 'requestNo', 'applicantName', 'expenseType', 'totalAmount', 'reason', 'status', 'createdAt'],
                    columns: [{text: '单号', dataIndex: 'requestNo', width: 130}, {
                        text: '申请人', dataIndex: 'applicantName', width: 120,
                        renderer: Hui.util.GridCrud.qtipOf(function (v) { return Ext.String.htmlEncode(v || ''); })
                    }, {
                        text: '类型', dataIndex: 'expenseType', width: 100,
                        renderer: function (v) { return Ext.String.htmlEncode(v || '—'); }
                    }, {
                        text: '金额', dataIndex: 'totalAmount', width: 110, align: 'right',
                        renderer: function (v) { return (v === null || v === undefined || v === '') ? '—' : Number(v).toFixed(2); }
                    }, {
                        text: '事由', dataIndex: 'reason', flex: 1,
                        renderer: Hui.util.GridCrud.qtipOf(function (v) { return Ext.String.htmlEncode(v || ''); })
                    }].concat(commonTail)
                })
            ]
        }];

        me.callParent(arguments);
    }
});
