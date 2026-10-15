/**
 * 博客文章治理：对齐 Core `BlogAdminController`。上半是服务端分页的文章列表
 * （keyword 命中标题/摘要，Core 无排序入参），右半是选中文章的评论树（`comments` 端点整表返回、不分页）。
 * 写操作只有两个：`PUT posts/{id}/status` 改状态（草稿/已发布/已隐藏），`DELETE posts/{id}` 删除并连带清评论。
 * 标签维护（`tags` / `tags/save` / `tags/{id}`）不在这张页里，留给内容配置页。
 */
Ext.define('Hui.view.content.Blog', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.content-blog',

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
            // BlogPostStatus：Draft 0 / Published 1 / Hidden 2
            statusText = { 0: '草稿', 1: '已发布', 2: '已隐藏' },
            currentPost = null;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '标题 / 摘要',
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
                    data: [{ value: '', text: '全部状态' }, { value: 0, text: '草稿' },
                        { value: 1, text: '已发布' }, { value: 2, text: '已隐藏' }]
                },
                value: ''
            }),
            S_Author = Hui.util.UserNames.combo({
                emptyText: '按作者过滤',
                width: 170
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                status: S_Status.getValue() === undefined ? '' : S_Status.getValue(),
                authorId: S_Author.getValue() || ''
            };
        }
        //#endregion

        //#region 主表：文章
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'authorId', 'authorName', 'title', 'summary', 'cover', 'status', 'publishedAt',
                'viewCount', 'commentCount', 'likeCount', 'favoriteCount', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/blog/posts'),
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
                    Ext.toast(error.title || '文章列表加载失败 (' + error.status + ')');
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
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid', allowColumnPermission: true }],
            store: m_store,
            selModel: { mode: 'SINGLE' },
            viewConfig: {
                deferEmptyText: false,
                emptyText: '选条件后点"搜索"加载文章',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '标题',
                dataIndex: 'title',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '作者',
                dataIndex: 'authorName',
                width: 110,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 84,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 1 ? 'hui-tag-ok' : value === 0 ? 'hui-tag-warn' : 'hui-tag-off') +
                        '">' + statusText[value] + '</span>';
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
                xtype: 'numbercolumn',
                text: '收藏',
                dataIndex: 'favoriteCount',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                text: '发布时间',
                dataIndex: 'publishedAt',
                width: 140,
                renderer: dateText
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 140,
                renderer: dateText
            }, {
                text: '操作',
                width: 108,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="status">改状态</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_Keyword, S_Status, S_Author, Ext.create('Ext.button.Button', {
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
            height: 300,
            minHeight: 150,
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 's_grid' }],
            store: s_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '先在上方选中一篇文章',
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
                width: 100,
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
            S_Status.setValue('');
            S_Author.setValue('');
            Search();
        }

        function LoadComments(postId) {
            if (!postId) {
                s_store.removeAll();
                return;
            }
            Hui.util.Api.request({
                url: 'admin/blog/comments?postId=' + encodeURIComponent(postId)
            }).then(function (list) {
                s_store.loadData(list || []);
            }).catch(function (error) {
                s_store.removeAll();
                Ext.toast(error.title || '评论加载失败 (' + error.status + ')');
            });
        }

        function openStatusEditor(record) {
            var form = Ext.create('Ext.form.Panel', {
                bodyPadding: 16,
                items: [{
                    xtype: 'combobox',
                    name: 'status',
                    fieldLabel: '文章状态',
                    anchor: '100%',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{ value: 0, text: '草稿' }, { value: 1, text: '已发布' }, { value: 2, text: '已隐藏' }]
                    },
                    value: record.get('status')
                }]
            });

            Ext.create('Ext.window.Window', {
                title: '改状态 · ' + Ext.String.htmlEncode(record.get('title')),
                width: 380,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function (win) {
                        win.up('window').close();
                    }
                }, {
                    text: '保存',
                    handler: function (button) {
                        var status = form.getForm().findField('status').getValue();

                        if (status === record.get('status')) {
                            Ext.toast('状态没有变化');
                            return;
                        }
                        button.setDisabled(true).setText('保存中...');
                        Hui.util.Api.request({
                            url: 'admin/blog/posts/' + record.get('id') + '/status',
                            method: 'PUT',
                            data: { status: Number(status) }
                        }).then(function () {
                            Ext.toast('状态已更新');
                            button.up('window').close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('保存');
                            Ext.toast(error.title || '状态更新失败 (' + error.status + ')');
                        });
                    }
                }]
            }).show();
        }

        function deletePost(record) {
            Ext.Msg.confirm('删除文章',
                '确定删除「' + Ext.String.htmlEncode(record.get('title')) + '」？其评论与点赞收藏会一并清除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/blog/posts/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        s_store.removeAll();
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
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
                    Hui.util.Api.request({
                        url: 'admin/blog/comments/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        LoadComments(currentPost && currentPost.get('id'));
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'status') {
                openStatusEditor(record);
            } else {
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
            s_grid.setTitle(currentPost ? '评论 · ' + currentPost.get('title') : '评论');
            LoadComments(currentPost && currentPost.get('id'));
        });
        //#endregion

        me.items = [m_grid, s_grid];

        me.callParent(arguments);

        me.on('afterRender', function () {
            Hui.util.UserNames.fillCombo(S_Author);
            // 列表作者名由 DTO 直接给，只有评论子表的 userId 需要映射
            Hui.util.UserNames.load(function () {
                s_grid.getView().refresh();
            });
        }, me, { single: true });
    }
});
