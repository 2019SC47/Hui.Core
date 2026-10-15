/**
 * 好友关系治理：对齐 Core `SocialAdminController`。上半是好友关系（服务端已把双方姓名解好，
 * 前端不用再映射），写操作只有"解除好友"，且它走的是 `DELETE friends?userId=&friendId=` 两个查询参数、
 * 同时删双向记录；下半是好友申请，Core 没有提供管理端处理端点（接受/驳回在用户端），所以只读。
 */
Ext.define('Hui.view.content.Social', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.content-social',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.util.UserNames'
    ],

    cls: 'hui-page',
    layout: 'border',

    initComponent: function () {
        var me = this;

        //#region 查询控件
        var S_FriendUser = Hui.util.UserNames.combo({
                emptyText: '按用户过滤好友',
                width: 180
            }),
            S_RequestStatus = Ext.create('Ext.form.field.ComboBox', {
                width: 118,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部状态' }, { value: 0, text: '待处理' },
                        { value: 1, text: '已接受' }, { value: 2, text: '已拒绝' }]
                },
                value: ''
            }),
            S_RequestUser = Hui.util.UserNames.combo({
                emptyText: '按任一方过滤',
                width: 180
            });
        //#endregion

        //#region 主表：好友关系
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['userId', 'friendId', 'userName', 'friendName', 'remark', 'groupId', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/social/friends'),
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
                    Ext.apply(store.proxy.extraParams, { userId: S_FriendUser.getValue() || '' });
                },
                load: function (store, records, successful, operation) {
                    var error;

                    if (successful) {
                        return;
                    }
                    error = Hui.util.Api.buildError(operation);
                    Ext.toast(error.title || '好友列表加载失败 (' + error.status + ')');
                }
            }
        });

        function dateText(value) {
            return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            region: 'center',
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid', allowColumnPermission: true }],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '选条件后点"搜索"加载好友关系',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '用户',
                dataIndex: 'userName',
                width: 140,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    return Ext.String.htmlEncode(value || Hui.util.UserNames.text(record.get('userId')));
                })
            }, {
                text: '好友',
                dataIndex: 'friendName',
                width: 140,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    return Ext.String.htmlEncode(value || Hui.util.UserNames.text(record.get('friendId')));
                })
            }, {
                text: '备注',
                dataIndex: 'remark',
                width: 160,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                })
            }, {
                text: '分组',
                dataIndex: 'groupId',
                width: 120,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '未分组';
                }
            }, {
                text: '成为好友',
                dataIndex: 'createdAt',
                width: 150,
                renderer: dateText
            }, {
                text: '操作',
                width: 88,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="unbind">解除好友</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_FriendUser, Ext.create('Ext.button.Button', {
                    text: '搜索',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: function () {
                        m_store.loadPage(1);
                    }
                }), Ext.create('Ext.button.Button', {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: function () {
                        S_FriendUser.setValue('');
                        m_store.loadPage(1);
                    }
                }), '->', Ext.create('Ext.button.Button', {
                    text: '重载',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: function () {
                        m_store.loadPage(m_store.currentPage);
                    }
                })]
            }]
        });
        //#endregion

        //#region 子表：好友申请（只读）
        var s_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'fromUserId', 'toUserId', 'fromUserName', 'toUserName', 'message', 'status', 'createdAt', 'handledAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/social/requests'),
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
                    Ext.apply(store.proxy.extraParams, {
                        status: S_RequestStatus.getValue() === undefined ? '' : S_RequestStatus.getValue(),
                        userId: S_RequestUser.getValue() || ''
                    });
                },
                load: function (store, records, successful, operation) {
                    var error;

                    if (successful) {
                        return;
                    }
                    error = Hui.util.Api.buildError(operation);
                    Ext.toast(error.title || '好友申请加载失败 (' + error.status + ')');
                }
            }
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            region: 'south',
            split: true,
            height: 280,
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 's_grid' }],
            store: s_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '选条件后点"搜索"加载好友申请',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '申请时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: dateText
            }, {
                text: '发起方',
                dataIndex: 'fromUserName',
                width: 140,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    return Ext.String.htmlEncode(value || Hui.util.UserNames.text(record.get('fromUserId')));
                })
            }, {
                text: '接收方',
                dataIndex: 'toUserName',
                width: 140,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    return Ext.String.htmlEncode(value || Hui.util.UserNames.text(record.get('toUserId')));
                })
            }, {
                text: '申请留言',
                dataIndex: 'message',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                })
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 0 ? 'hui-tag-warn' : value === 1 ? 'hui-tag-ok' : 'hui-tag-off') +
                        '">' + (value === 0 ? '待处理' : value === 1 ? '已接受' : '已拒绝') + '</span>';
                }
            }, {
                text: '处理时间',
                dataIndex: 'handledAt',
                width: 150,
                renderer: dateText
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_RequestStatus, S_RequestUser, Ext.create('Ext.button.Button', {
                    text: '搜索',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: function () {
                        s_store.loadPage(1);
                    }
                }), Ext.create('Ext.button.Button', {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: function () {
                        S_RequestStatus.setValue(0);
                        S_RequestUser.setValue('');
                        s_store.loadPage(1);
                    }
                }), '->', {
                    xtype: 'tbtext',
                    cls: 'hui-state-text',
                    text: '申请由用户本人在用户端接受或拒绝，管理端只读'
                }]
            }]
        });
        //#endregion

        //#region 各种方法
        function unbind(record) {
            Ext.Msg.confirm('解除好友',
                '确定解除「' + Ext.String.htmlEncode(record.get('userName') || record.get('userId')) +
                '」与「' + Ext.String.htmlEncode(record.get('friendName') || record.get('friendId')) +
                '」的好友关系？双向记录会一起删除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/social/friends?userId=' + encodeURIComponent(record.get('userId')) +
                            '&friendId=' + encodeURIComponent(record.get('friendId')),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已解除');
                        m_store.loadPage(m_store.currentPage);
                    }).catch(function (error) {
                        Ext.toast(error.title || '解除失败 (' + error.status + ')');
                    });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'unbind') {
                unbind(record);
            }
        });
        //#endregion

        me.items = [m_grid, s_grid];

        me.callParent(arguments);

        me.on('afterRender', function () {
            Hui.util.UserNames.fillCombo(S_FriendUser);
            Hui.util.UserNames.fillCombo(S_RequestUser);
        }, me, { single: true });
    }
});
