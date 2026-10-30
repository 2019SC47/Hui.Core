/**
 * 社区动态治理：对齐 Core `SpaceAdminController`。该模块管理端只有两个写口——删动态、删评论，
 * 没有任何状态或审核端点（`SpaceVisibility` 是用户自己的隐私设置，管理端不改），所以页面上不出编辑入口。
 * keyword 命中的是正文（Core 只 Like Content），右半评论整表返回、不分页。
 */
Ext.define('Hui.view.content.Space', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.content-space',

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
            // SpaceVisibility：Public 0 / Private 1 / Friends 2
            visibilityText = { 0: '公开', 1: '仅自己', 2: '好友可见' },
            currentPost = null,
            // 行内删除没有按钮禁用，confirm 确认后在途期间再点同一行会重复 DELETE，
            // 第二发只会收到 404 并报"删除失败"，按行挡住在途请求
            postActingId = null,
            commentActingId = null;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '动态正文关键字',
                selectOnFocus: true
            }),
            S_Visibility = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部可见性' }, { value: 0, text: '公开' },
                        { value: 1, text: '仅自己' }, { value: 2, text: '好友可见' }]
                },
                value: ''
            }),
            S_User = Hui.util.UserNames.combo({
                emptyText: '按发布人过滤',
                width: 170
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                visibility: S_Visibility.getValue() === undefined ? '' : S_Visibility.getValue(),
                userId: S_User.getValue() || ''
            };
        }
        //#endregion

        //#region 主表：动态
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'userId', 'userName', 'content', 'visibility', 'commentCount', 'likeCount', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/space/posts'),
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
                    Ext.toast(error.title || '动态列表加载失败 (' + error.status + ')');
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
                emptyText: '选条件后点"搜索"加载动态',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '发布时间',
                dataIndex: 'createdAt',
                width: 140,
                renderer: dateText
            }, {
                text: '发布人',
                dataIndex: 'userName',
                width: 110,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '正文',
                dataIndex: 'content',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '可见性',
                dataIndex: 'visibility',
                width: 96,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 0 ? 'hui-tag-ok' : value === 1 ? 'hui-tag-off' : 'hui-tag-warn') +
                        '">' + (visibilityText[value] || value) + '</span>';
                }
            }, {
                xtype: 'numbercolumn',
                text: '评论',
                dataIndex: 'commentCount',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                xtype: 'numbercolumn',
                text: '点赞',
                dataIndex: 'likeCount',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                text: '操作',
                width: 56,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_Keyword, S_Visibility, S_User, Ext.create('Ext.button.Button', {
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
                    handler: ReloadGrid
                })]
            }]
        });
        //#endregion

        //#region 子表：评论
        var s_store = Ext.create('Ext.data.JsonStore', {
            fields: ['id', 'postId', 'userId', 'parentId', 'replyUserId', 'content', 'createdAt']
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            title: '评论',
            region: 'south',
            split: true,
            height: 280,
            minHeight: 140,
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 's_grid' }],
            store: s_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '先在上方选中一条动态',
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
                    return '<a class="hui-link" data-act="del-comment">删除</a>';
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
            S_Visibility.setValue('');
            S_User.setValue('');
            Search();
        }

        function LoadComments(postId) {
            if (!postId) {
                s_store.removeAll();
                return;
            }
            Hui.util.Api.request({
                url: 'admin/space/comments?postId=' + encodeURIComponent(postId)
            }).then(function (list) {
                s_store.loadData(list || []);
            }).catch(function (error) {
                s_store.removeAll();
                Ext.toast(error.title || '评论加载失败 (' + error.status + ')');
            });
        }

        function deletePost(record) {
            Ext.Msg.confirm('删除动态',
                '确定删除这条动态？其评论与点赞会一并清除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    if (postActingId === record.get('id')) {
                        return;
                    }
                    postActingId = record.get('id');
                    Hui.util.Api.request({
                        url: 'admin/space/posts/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        s_store.removeAll();
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    }).finally(function () {
                        postActingId = null;
                    });
                });
        }

        function deleteComment(record) {
            Ext.Msg.confirm('删除评论',
                '确定删除这条评论？它下面的回复会一起删除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    if (commentActingId === record.get('id')) {
                        return;
                    }
                    commentActingId = record.get('id');
                    Hui.util.Api.request({
                        url: 'admin/space/comments/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        LoadComments(currentPost && currentPost.get('id'));
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    }).finally(function () {
                        commentActingId = null;
                    });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'delete') {
                deletePost(record);
            }
        });

        s_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'del-comment') {
                deleteComment(record);
            }
        });

        m_grid.on('selectionchange', function (selModel, selected) {
            currentPost = selected.length ? selected[0] : null;
            LoadComments(currentPost && currentPost.get('id'));
        });
        //#endregion

        me.items = [m_grid, s_grid];

        me.callParent(arguments);

        me.on('afterRender', function () {
            Hui.util.UserNames.fillCombo(S_User);
            // 列表发布人名由 DTO 直接给，只有评论子表的 userId 需要映射
            Hui.util.UserNames.load(function () {
                s_grid.getView().refresh();
            });
        }, me, { single: true });
    }
});
