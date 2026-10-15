/**
 * 播客治理：对齐 Core `PodcastAdminController`。列表是服务端分页（keyword 命中标题/简介/账号/昵称），
 * 写端点只有改状态与删除两个，都没有"编辑播客资料"，所以列表只读、动作走确认框。
 * PlayCount 在 Core 是分集求和，页面不参与计算；EpisodeCount 才是库里存的期数。
 */
Ext.define('Hui.view.podcast.Podcast', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.podcast-podcast',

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
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            // Core 出参就是 draft/published/offline 三个字符串（Hidden 映射成 offline）
            statusText = { draft: '草稿', published: '已发布', offline: '已下线' },
            categories = [];

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '标题 / 简介 / 作者',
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
        // 服务端分页只认 pageIndex/pageSize，Core 没有排序入参，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'title', 'cover', 'authorId', 'authorName', 'categoryId', 'episodeCount',
                'playCount', 'subscribeCount', 'description', 'status', 'publishedAt', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/podcast/podcasts'),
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

        function categoryName(value) {
            var row = categories.find(function (x) { return x.id === value; });
            return row ? row.name : '<span class="hui-cell-sub">未分类</span>';
        }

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
                    return value ? categoryName(value) : '<span class="hui-cell-sub">未分类</span>';
                }
            }, {
                xtype: 'numbercolumn',
                text: '期数',
                dataIndex: 'episodeCount',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                xtype: 'numbercolumn',
                text: '播放',
                dataIndex: 'playCount',
                width: 80,
                align: 'right',
                format: '0'
            }, {
                xtype: 'numbercolumn',
                text: '订阅',
                dataIndex: 'subscribeCount',
                width: 70,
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
            S_Status.reset();
            S_Category.setValue('');
            Search();
        }

        function LoadCategories() {
            return Hui.util.Api.request({ url: 'admin/podcast/categories' }).then(function (list) {
                categories = list || [];
                S_Category.getStore().loadData(
                    [{ value: '', text: '全部分类' }].concat(categories.map(function (x) {
                        return { value: x.id, text: x.name };
                    })), false);
            }).catch(function (error) {
                Ext.toast(error.title || '播客分类加载失败 (' + error.status + ')');
            });
        }

        // Core 的两个写端点是 200 + data:null（不再返回 204），成功只以 Api 的 Promise resolve 为准
        function setStatus(record, status, doneText) {
            Hui.util.Api.request({
                url: 'admin/podcast/podcasts/' + record.get('id') + '/status',
                method: 'PUT',
                data: { status: status }
            }).then(function () {
                Ext.toast(doneText);
                ReloadGrid();
            }).catch(function (error) {
                Ext.toast(error.title || '操作失败 (' + error.status + ')');
            });
        }

        function removePodcast(record) {
            Ext.Msg.confirm('删除播客',
                '确定删除「' + Ext.String.htmlEncode(record.get('title')) + '」？分集与订阅关系会一并清除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/podcast/podcasts/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('播客已删除');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }

        // 操作列是文字链接，按 data-act 分派（actioncolumn 在本版本不渲染纯文字项）
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            switch (target.getAttribute('data-act')) {
                case 'publish':
                    setStatus(record, 'published', '已上线');
                    break;
                case 'offline':
                    setStatus(record, 'offline', '已下线');
                    break;
                case 'delete':
                    removePodcast(record);
                    break;
            }
        });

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
        //#endregion

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Status, S_Category, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);

        // 分类下拉是页面的过滤条件之一，与主表分开加载；主表按惯例不自动查询
        me.on('afterRender', function () {
            if (!categories.length) {
                LoadCategories();
            }
        });
    }
});
