/**
 * 视频治理：对齐 Core `VideoAdminController`。上半是服务端分页的视频列表
 * （keyword 命中标题/账号/昵称，status 只认 draft/published/offline，非法值 Core 当作不过滤），
 * 下半是选中视频的弹幕（同样服务端分页，`videoId` 由上方选中行带入）。
 * 写端点只有三类：改视频状态、删视频（连带清评论与弹幕）、弹幕的启用与删除。
 * 评论治理是独立一张页（`view/video/Comment.js`），不在这张表里混排。
 */
Ext.define('Hui.view.video.Video', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.video-video',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: 'border',

    initComponent: function () {
        var me = this,
            // Core 出参就是这三个字符串，Hidden 映射成 offline
            statusText = { draft: '草稿', published: '已发布', offline: '已下线' },
            modeText = { scroll: '滚动', top: '顶部', bottom: '底部' },
            categories = [],
            currentVideo = null;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '标题 / 作者账号 / 昵称',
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
                    data: [{ value: '', text: '全部状态' }, { value: 'draft', text: '草稿' },
                        { value: 'published', text: '已发布' }, { value: 'offline', text: '已下线' }]
                },
                value: ''
            }),
            S_Category = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部分类' }]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                status: S_Status.getValue() || '',
                categoryId: S_Category.getValue() || ''
            };
        }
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

        //#region 主表
        // 服务端分页只认 pageIndex/pageSize，Core 没有排序入参，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'title', 'cover', 'authorId', 'authorName', 'categoryId', 'durationSeconds',
                'playCount', 'likeCount', 'commentCount', 'danmakuCount', 'status', 'publishedAt', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/video/videos'),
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

        function durationText(seconds) {
            // 弹幕时间点是秒的小数（7.5），向下取整再格式化，否则会拼出 "0:7.5"
            var total = Math.floor(Number(seconds) || 0);

            return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
        }

        function categoryName(value) {
            var row = categories.find(function (x) { return x.id === value; });
            return row ? row.name : '未分类';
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
                emptyText: '填写条件后点"查询"加载视频，选中一行看它的弹幕',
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
                text: '分类',
                dataIndex: 'categoryId',
                width: 110,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(categoryName(value)) : '<span class="hui-cell-sub">未分类</span>';
                }
            }, {
                text: '时长',
                dataIndex: 'durationSeconds',
                width: 70,
                align: 'right',
                renderer: durationText
            }, {
                xtype: 'numbercolumn',
                text: '播放',
                dataIndex: 'playCount',
                width: 76,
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
                text: '评论',
                dataIndex: 'commentCount',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                xtype: 'numbercolumn',
                text: '弹幕',
                dataIndex: 'danmakuCount',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 84,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 'published' ? 'hui-tag-ok' : value === 'draft' ? 'hui-tag-warn' : 'hui-tag-off') +
                        '">' + (statusText[value] || value) + '</span>';
                }
            }, {
                text: '发布时间',
                dataIndex: 'publishedAt',
                width: 130,
                renderer: dateText
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: dateText
            }, {
                text: '操作',
                width: 118,
                menuDisabled: true,
                renderer: function (value, meta, record) {
                    var next = record.get('status') === 'published'
                        ? '<a class="hui-link" data-act="offline">下线</a>'
                        : '<a class="hui-link" data-act="publish">上线</a>';

                    return next + '<span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_Keyword, S_Status, S_Category, Ext.create('Ext.button.Button', {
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

        //#region 子表：弹幕
        var s_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'videoId', 'videoTitle', 'authorId', 'authorName', 'content',
                'time', 'color', 'mode', 'enabled', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/video/danmaku'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                extraParams: { videoId: '' },
                reader: {
                    type: 'json',
                    rootProperty: 'data.items',
                    totalProperty: 'data.totalCount'
                }
            }
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            title: '弹幕',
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
                emptyText: '先在上方选中一个视频',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '时间点',
                dataIndex: 'time',
                width: 80,
                align: 'right',
                renderer: function (value) {
                    return durationText(value);
                }
            }, {
                text: '内容',
                dataIndex: 'content',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    return '<span style="color:' + Ext.String.htmlEncode(record.get('color') || '#333') + '">' +
                        Ext.String.htmlEncode(value) + '</span>';
                })
            }, {
                text: '发送人',
                dataIndex: 'authorName',
                width: 110,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '模式',
                dataIndex: 'mode',
                width: 70,
                renderer: function (value) {
                    return '<span class="hui-cell-sub">' + Ext.String.htmlEncode(modeText[value] || value) + '</span>';
                }
            }, {
                text: '启用',
                dataIndex: 'enabled',
                width: 72,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">显示' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '发送时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: dateText
            }, {
                text: '操作',
                width: 118,
                menuDisabled: true,
                renderer: function (value, meta, record) {
                    var next = record.get('enabled')
                        ? '<a class="hui-link" data-act="disable">停用</a>'
                        : '<a class="hui-link" data-act="enable">启用</a>';

                    return next + '<span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="del">删除</a>';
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
            S_Keyword.reset();
            S_Status.setValue('');
            S_Category.setValue('');
            Search();
        }

        function LoadCategories() {
            return Hui.util.Api.request({ url: 'admin/video/categories' }).then(function (list) {
                categories = list || [];
                S_Category.getStore().loadData(
                    [{ value: '', text: '全部分类' }].concat(categories.map(function (x) {
                        return { value: x.id, text: x.name };
                    })), false);
            }).catch(function (error) {
                Ext.toast(error.title || '视频分类加载失败 (' + error.status + ')');
            });
        }

        function LoadDanmaku(videoId) {
            if (!videoId) {
                s_store.removeAll();
                return;
            }
            s_store.getProxy().extraParams.videoId = videoId;
            s_store.loadPage(1);
        }

        // 三个写端点在 Core 是 200 + data:null（不再返回 204），成功只以 Api 的 Promise resolve 为准
        function post(url, method, data, doneText, reload) {
            Hui.util.Api.request({ url: url, method: method, data: data }).then(function () {
                Ext.toast(doneText);
                reload();
            }).catch(function (error) {
                Ext.toast(error.title || '操作失败 (' + error.status + ')');
            });
        }

        function setVideoStatus(record, status, doneText) {
            post('admin/video/videos/' + record.get('id') + '/status', 'PUT', { status: status }, doneText, ReloadGrid);
        }

        function removeVideo(record) {
            Ext.Msg.confirm('删除视频',
                '确定删除「' + Ext.String.htmlEncode(record.get('title')) + '」？它的评论与弹幕会一并删除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    post('admin/video/videos/' + record.get('id'), 'DELETE', undefined, '视频已删除', function () {
                        // 删的正是当前选中行时先清掉从表，避免留下一屏孤儿弹幕
                        if (currentVideo && currentVideo.get('id') === record.get('id')) {
                            LoadDanmaku(null);
                        }
                        ReloadGrid();
                    });
                });
        }

        m_grid.on('select', function (view, record) {
            currentVideo = record;
            LoadDanmaku(record.get('id'));
        });

        m_grid.on('itemclick', function (view, record) {
            var target = view.getNode(record.index) &&
                Ext.fly(view.getNode(record.index)).down('[data-act]');

            // 点操作列时先保证这行是选中的，从表跟着换，再走下面的动作分派
            if (target && !view.getSelectionCount()) {
                view.select(record);
            }
        });

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            switch (target.getAttribute('data-act')) {
                case 'publish':
                    setVideoStatus(record, 'published', '已上线');
                    break;
                case 'offline':
                    setVideoStatus(record, 'offline', '已下线');
                    break;
                case 'delete':
                    removeVideo(record);
                    break;
            }
        });

        s_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            switch (target.getAttribute('data-act')) {
                case 'enable':
                    post('admin/video/danmaku/' + record.get('id') + '/enabled', 'PUT',
                        { enabled: true }, '弹幕已启用', function () { s_store.reload(); });
                    break;
                case 'disable':
                    post('admin/video/danmaku/' + record.get('id') + '/enabled', 'PUT',
                        { enabled: false }, '弹幕已停用', function () { s_store.reload(); });
                    break;
                case 'del':
                    post('admin/video/danmaku/' + record.get('id'), 'DELETE', undefined,
                        '弹幕已删除', function () {
                            s_store.reload();
                            // Core 删弹幕会回退视频的 DanmakuCount，计数列要跟上
                            ReloadGrid();
                        });
                    break;
            }
        });
        //#endregion

        me.items = [loadErrorCmp, m_grid, s_grid];

        me.callParent(arguments);

        // 分类是过滤条件之一，与主表分开加载；主表按惯例不自动查询
        me.on('afterRender', function () {
            if (!categories.length) {
                LoadCategories();
            }
        });
    }
});
