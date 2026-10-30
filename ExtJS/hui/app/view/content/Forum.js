/**
 * 论坛主题治理：对齐 Core `ForumAdminController`。Core 把"状态 / 置顶 / 加精"塞在同一个
 * `PUT topics/{id}` 里（`ChangeForumTopicInput` 三字段一起提交），所以页面上是一个"设置"弹窗而不是三个开关；
 * 主题状态只有 1 已发布 / 2 已隐藏 / 3 已关闭（没有 0）。右半是该主题的回帖（整表返回、不分页）。
 */
Ext.define('Hui.view.content.Forum', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.content-forum',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.util.UserNames',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: 'border',

    initComponent: function () {
        var me = this,
            // ForumTopicStatus：Published 1 / Hidden 2 / Closed 3
            statusText = { 1: '已发布', 2: '已隐藏', 3: '已关闭' },
            boards = [],
            currentTopic = null,
            // 行内删除没有按钮禁用，confirm 确认后在途期间再点同一行会重复 DELETE，
            // 第二发只会收到 404 并报"删除失败"，按行挡住在途请求
            topicActingId = null,
            replyActingId = null;

        //#region 依赖候选
        function boardText(boardId) {
            var found = Ext.Array.findBy(boards, function (item) {
                return item.id === boardId;
            });
            return found ? found.name : Ext.String.htmlEncode(boardId || '—');
        }

        function LoadBoards() {
            return Hui.util.Api.request({ url: 'admin/forum/boards' }).then(function (list) {
                boards = list || [];
                //Core 只给扁平 parentId 列表，这里按父子顺序摊平，子版块名前一格缩进
                S_Board.getStore().loadData(
                    [{ value: '', text: '全部版块' }].concat(flattenBoards(null, 0)), false);
            }).catch(function (error) {
                Ext.toast(error.title || '版块列表加载失败 (' + error.status + ')');
            });
        }

        function flattenBoards(parentId, level) {
            var result = [];

            Ext.Array.each(boards, function (board) {
                if ((board.parentId || null) !== (parentId || null)) {
                    return;
                }
                result.push({ value: board.id, text: Ext.String.repeat('　', level) + board.name });
                result = result.concat(flattenBoards(board.id, level + 1));
            });
            return result;
        }
        //#endregion

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 190,
                emptyText: '标题关键字',
                selectOnFocus: true
            }),
            S_Board = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部版块' }]
                },
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 106,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部状态' }, { value: 1, text: '已发布' },
                        { value: 2, text: '已隐藏' }, { value: 3, text: '已关闭' }]
                },
                value: ''
            }),
            S_Author = Hui.util.UserNames.combo({
                emptyText: '按作者过滤',
                width: 160
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                boardId: S_Board.getValue() || '',
                status: S_Status.getValue() === undefined ? '' : S_Status.getValue(),
                authorId: S_Author.getValue() || ''
            };
        }
        //#endregion

        //#region 主表：主题
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'boardId', 'authorId', 'authorName', 'title', 'status', 'isTop', 'isEssence',
                'viewCount', 'replyCount', 'likeCount', 'favoriteCount', 'lastReplyAt', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/forum/topics'),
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
                    var error;

                    if (successful) {
                        return;
                    }
                    error = Hui.util.Api.buildError(operation);
                    Ext.toast(error.title || '主题列表加载失败 (' + error.status + ')');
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
            margin: '0 0 6 0',
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            store: m_store,
            selModel: { mode: 'SINGLE' },
            viewConfig: {
                deferEmptyText: false,
                emptyText: '选条件后点"搜索"加载主题',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '标题',
                dataIndex: 'title',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    var marks = [];

                    if (record.get('isTop')) {
                        marks.push('<span class="hui-tag hui-tag-warn">置顶</span>');
                    }
                    if (record.get('isEssence')) {
                        marks.push('<span class="hui-tag hui-tag-ok">加精</span>');
                    }
                    return Ext.String.htmlEncode(value) + (marks.length ? ' ' + marks.join(' ') : '');
                })
            }, {
                text: '版块',
                dataIndex: 'boardId',
                width: 110,
                renderer: boardText
            }, {
                text: '作者',
                dataIndex: 'authorName',
                width: 106,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 84,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 1 ? 'hui-tag-ok' : value === 2 ? 'hui-tag-warn' : 'hui-tag-off') +
                        '">' + (statusText[value] || value) + '</span>';
                }
            }, {
                xtype: 'numbercolumn',
                text: '浏览',
                dataIndex: 'viewCount',
                width: 70,
                align: 'right',
                format: '0'
            }, {
                xtype: 'numbercolumn',
                text: '回帖',
                dataIndex: 'replyCount',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                text: '最后回复',
                dataIndex: 'lastReplyAt',
                width: 140,
                renderer: dateText
            }, {
                text: '发布时间',
                dataIndex: 'createdAt',
                width: 140,
                renderer: dateText
            }, {
                text: '操作',
                width: 100,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="setting">设置</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_Keyword, S_Board, S_Status, S_Author, Ext.create('Ext.button.Button', {
                    text: '搜索',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: Search
                }), Ext.create('Ext.button.Button', {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: Reset
                }), '->', Ext.create('Ext.button.Button', {
                    text: '重载',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: function () {
                        LoadBoards();
                        ReloadGrid();
                    }
                })]
            }]
        });
        //#endregion

        //#region 子表：回帖
        var s_store = Ext.create('Ext.data.JsonStore', {
            fields: ['id', 'topicId', 'userId', 'parentId', 'replyUserId', 'content', 'createdAt']
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            title: '回帖',
            region: 'south',
            split: true,
            height: 300,
            minHeight: 150,
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 's_grid' }],
            store: s_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '先在上方选中一个主题',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: dateText
            }, {
                text: '内容',
                dataIndex: 'content',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    var prefix = record.get('parentId')
                        ? '<span class="hui-state-text">回复 ' +
                            Ext.String.htmlEncode(Hui.util.UserNames.text(record.get('replyUserId'))) + '：</span>'
                        : '';
                    return prefix + Ext.String.htmlEncode(value);
                })
            }, {
                text: '用户',
                dataIndex: 'userId',
                width: 96,
                renderer: function (value) {
                    return Ext.String.htmlEncode(Hui.util.UserNames.text(value));
                }
            }, {
                text: '操作',
                width: 56,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="del-reply">删除</a>';
                }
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
            S_Board.setValue('');
            S_Status.setValue('');
            S_Author.setValue('');
            Search();
        }

        function LoadReplies(topicId) {
            if (!topicId) {
                s_store.removeAll();
                return;
            }
            Hui.util.Api.request({
                url: 'admin/forum/replies?topicId=' + encodeURIComponent(topicId)
            }).then(function (list) {
                s_store.loadData(list || []);
            }).catch(function (error) {
                s_store.removeAll();
                Ext.toast(error.title || '回帖加载失败 (' + error.status + ')');
            });
        }

        function openSetting(record) {
            var form = Ext.create('Ext.form.Panel', {
                bodyPadding: 16,
                defaults: {
                    anchor: '100%',
                    labelWidth: 72,
                    msgTarget: 'under'
                },
                items: [{
                    xtype: 'combobox',
                    name: 'status',
                    fieldLabel: '主题状态',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{ value: 1, text: '已发布' }, { value: 2, text: '已隐藏' }, { value: 3, text: '已关闭' }]
                    },
                    value: record.get('status')
                }, {
                    xtype: 'checkboxfield',
                    name: 'isTop',
                    boxLabel: '置顶（在版块内排前）',
                    inputValue: true,
                    uncheckedValue: false,
                    checked: record.get('isTop') === true,
                    margin: '0 0 10'
                }, {
                    xtype: 'checkboxfield',
                    name: 'isEssence',
                    boxLabel: '加精',
                    inputValue: true,
                    uncheckedValue: false,
                    checked: record.get('isEssence') === true
                }]
            });

            Ext.create('Ext.window.Window', {
                title: '主题设置 · ' + Ext.String.htmlEncode(record.get('title')),
                width: 400,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function (button) {
                        button.up('window').close();
                    }
                }, {
                    text: '保存',
                    handler: function (button) {
                        var values = form.getValues();

                        button.setDisabled(true).setText('保存中...');
                        //Core 是三字段一体的 PUT，缺省会被当成取消，三项都要显式上送
                        Hui.util.Api.request({
                            url: 'admin/forum/topics/' + record.get('id'),
                            method: 'PUT',
                            data: {
                                status: Number(values.status),
                                isTop: values.isTop === true,
                                isEssence: values.isEssence === true
                            }
                        }).then(function () {
                            Ext.toast('设置已保存');
                            button.up('window').close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('保存');
                            Ext.toast(error.title || '设置保存失败 (' + error.status + ')');
                        });
                    }
                }]
            }).show();
        }

        function deleteTopic(record) {
            Ext.Msg.confirm('删除主题',
                '确定删除「' + Ext.String.htmlEncode(record.get('title')) + '」？其回帖会一并清除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    if (topicActingId === record.get('id')) {
                        return;
                    }
                    topicActingId = record.get('id');
                    Hui.util.Api.request({
                        url: 'admin/forum/topics/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        s_store.removeAll();
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    }).finally(function () {
                        topicActingId = null;
                    });
                });
        }

        function deleteReply(record) {
            Ext.Msg.confirm('删除回帖',
                '确定删除这条回帖？它下面的回复会一起删除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    if (replyActingId === record.get('id')) {
                        return;
                    }
                    replyActingId = record.get('id');
                    Hui.util.Api.request({
                        url: 'admin/forum/replies/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        LoadReplies(currentTopic && currentTopic.get('id'));
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    }).finally(function () {
                        replyActingId = null;
                    });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'setting') {
                openSetting(record);
            } else {
                deleteTopic(record);
            }
        });

        s_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'del-reply') {
                deleteReply(record);
            }
        });

        m_grid.on('selectionchange', function (selModel, selected) {
            currentTopic = selected.length ? selected[0] : null;
            s_grid.setTitle(currentTopic ? '回帖 · ' + currentTopic.get('title') : '回帖');
            LoadReplies(currentTopic && currentTopic.get('id'));
        });
        //#endregion

        me.items = [m_grid, s_grid];

        me.callParent(arguments);

        me.on('afterRender', function () {
            LoadBoards();
            Hui.util.UserNames.fillCombo(S_Author);
            // 列表作者名由 DTO 直接给，只有回帖子表的 userId 需要映射
            Hui.util.UserNames.load(function () {
                s_grid.getView().refresh();
            });
        }, me, { single: true });
    }
});
