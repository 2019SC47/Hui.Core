/**
 * 聊天治理：对齐 Core `ChatAdminController` 的四个端点。上半是服务端分页的会话列表
 * （type 只认 private/group/room，keyword 只命中 Name，不含 Description），
 * 下半是选中会话的消息（同样服务端分页，`sessionId` 由上方选中行带入，可按 senderId 再筛）。
 * 写操作只有删消息与删会话；删会话时 Core 在一个工作单元里级联清消息与成员。
 * MessageCount/MemberCount 是落库字段，Core 删消息不回算，所以删完只重载从表。
 * 菜单身份按 Core sql/seed/006 的行：route content/chat、component content/Chat、权限码 content.chat。
 */
Ext.define('Hui.view.content.Chat', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.content-chat',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.util.UserNames'
    ],

    cls: 'hui-page',
    layout: 'border',

    initComponent: function () {
        var me = this,
            typeText = { private: '私聊', group: '群组', room: '房间' },
            messageTypeText = { text: '文本', image: '图片', file: '文件', voice: '语音', recalled: '已撤回', system: '系统' },
            currentSession = null;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '会话名称关键字',
                selectOnFocus: true
            }),
            S_Type = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部类型' }, { value: 'private', text: '私聊' },
                        { value: 'group', text: '群组' }, { value: 'room', text: '房间' }]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                type: S_Type.getValue() || ''
            };
        }

        // 从表的发送人筛选：过滤参数是 senderId，候选池仍要一页用户；列里的名字吃服务端 senderName
        var S_Sender = Hui.util.UserNames.combo({
            emptyText: '按发送人过滤',
            width: 170
        });
        //#endregion

        //#region 加载失败提示
        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            region: 'north',
            margin: '0 0 6 0',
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

        //#region 主表：会话
        // 服务端分页只认 pageIndex/pageSize，Core 没有排序入参，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'type', 'name', 'description', 'isPublic', 'bizType', 'bizId', 'ownerId', 'ownerName',
                'memberCount', 'messageCount', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/chat/sessions'),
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

        function dateText(value) {
            return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            region: 'center',
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            store: m_store,
            selModel: { mode: 'SINGLE' },
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填写条件后点"查询"加载会话，选中一行看它的消息',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '会话',
                dataIndex: 'name',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    // 私聊会话 Core 不存名称，用群主名顶上，比空单元格好认；群主名由服务端下发，
                    // 账号已删除时 ownerName 为 null，只能给 —，不拿 GUID 凑名字。
                    return value ? Ext.String.htmlEncode(value)
                        : '<span class="hui-cell-sub">私聊 · ' +
                            Ext.String.htmlEncode(record.get('ownerName') || '—') + '</span>';
                })
            }, {
                text: '类型',
                dataIndex: 'type',
                width: 76,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 'room' ? 'hui-tag-warn' : 'hui-tag-ok') +
                        '">' + Ext.String.htmlEncode(typeText[value] || value) + '</span>';
                }
            }, {
                text: '公开',
                dataIndex: 'isPublic',
                width: 66,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">公开' : 'hui-tag-off">私密') + '</span>';
                }
            }, {
                text: '群主',
                dataIndex: 'ownerName',
                width: 100,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                xtype: 'numbercolumn',
                text: '成员',
                dataIndex: 'memberCount',
                width: 66,
                align: 'right',
                format: '0'
            }, {
                xtype: 'numbercolumn',
                text: '消息',
                dataIndex: 'messageCount',
                width: 66,
                align: 'right',
                format: '0'
            }, {
                text: '业务关联',
                dataIndex: 'bizType',
                width: 130,
                renderer: function (value, meta, record) {
                    return value ? Ext.String.htmlEncode(value + ' / ' + record.get('bizId'))
                        : '<span class="hui-cell-sub">—</span>';
                }
            }, {
                text: '说明',
                dataIndex: 'description',
                width: 180,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                })
            }, {
                text: '最近更新',
                dataIndex: 'updatedAt',
                width: 130,
                renderer: dateText
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: dateText
            }, {
                text: '操作',
                width: 56,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="del-session">删除</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_Keyword, S_Type, Ext.create('Ext.button.Button', {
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
            }]
        });
        //#endregion

        //#region 子表：消息
        var s_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'sessionId', 'senderId', 'senderName', 'messageType', 'content', 'fileUrl', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/chat/messages'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                extraParams: { sessionId: '', senderId: '' },
                reader: {
                    type: 'json',
                    rootProperty: 'data.items',
                    totalProperty: 'data.totalCount'
                }
            }
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            title: '消息',
            region: 'south',
            split: true,
            height: 260,
            minHeight: 150,
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 's_grid' }],
            store: s_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '先在上方选中一个会话',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '内容',
                dataIndex: 'content',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    var url = record.get('fileUrl');

                    // 图片/文件/语音消息正文为空，内容列回显存储路径
                    return value ? Ext.String.htmlEncode(value)
                        : url ? '<span class="hui-cell-sub">' +
                            Ext.String.htmlEncode(messageTypeText[record.get('messageType')] || '附件') + '：</span>' +
                            Ext.String.htmlEncode(url)
                        : '<span class="hui-cell-sub">—</span>';
                })
            }, {
                text: '类型',
                dataIndex: 'messageType',
                width: 84,
                renderer: function (value) {
                    return '<span class="hui-cell-sub">' + Ext.String.htmlEncode(messageTypeText[value] || value) + '</span>';
                }
            }, {
                text: '发送人',
                dataIndex: 'senderName',
                width: 110,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '发送时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: dateText
            }, {
                text: '操作',
                width: 56,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="del-message">删除</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_Sender, Ext.create('Ext.button.Button', {
                    text: '按发送人查询',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: function () {
                        LoadMessages(currentSession && currentSession.get('id'));
                    }
                })]
            }]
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
            S_Type.setValue('');
            Search();
        }

        function LoadMessages(sessionId) {
            if (!sessionId) {
                s_store.removeAll();
                return;
            }
            s_store.getProxy().extraParams.sessionId = sessionId;
            s_store.getProxy().extraParams.senderId = S_Sender.getValue() || '';
            s_store.loadPage(1);
        }

        // 两个删除端点在 Core 是 200 + data:null（不再返回 204），成功只以 Api 的 Promise resolve 为准
        function removeUrl(url, doneText, reload) {
            Hui.util.Api.request({ url: url, method: 'DELETE' }).then(function () {
                Ext.toast(doneText);
                reload();
            }).catch(function (error) {
                Ext.toast(error.title || '操作失败 (' + error.status + ')');
            });
        }

        function removeSession(record) {
            var label = record.get('name') || record.get('ownerName') || '—';

            Ext.Msg.confirm('删除会话',
                '确定删除「' + Ext.String.htmlEncode(label) + '」？它的消息与成员关系会一并删除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    removeUrl('admin/chat/sessions/' + record.get('id'), '会话已删除', function () {
                        // 删的正是当前选中会话时先清掉从表，避免留下一屏孤儿消息
                        if (currentSession && currentSession.get('id') === record.get('id')) {
                            currentSession = null;
                            LoadMessages(null);
                        }
                        ReloadGrid();
                    });
                });
        }

        m_grid.on('select', function (view, record) {
            currentSession = record;
            LoadMessages(record.get('id'));
        });

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'del-session') {
                removeSession(record);
            }
        });

        s_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'del-message') {
                removeUrl('admin/chat/messages/' + record.get('id'), '消息已删除', function () {
                    s_store.reload();
                });
            }
        });
        //#endregion

        me.items = [loadErrorCmp, m_grid, s_grid];

        me.callParent(arguments);

        // 主表按惯例不自动查询；这里只备发送人筛选的候选池，名字回显吃服务端下发的 senderName/ownerName
        me.on('afterRender', function () {
            Hui.util.UserNames.fillCombo(S_Sender);
        });
    }
});
