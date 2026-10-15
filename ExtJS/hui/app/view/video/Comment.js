/**
 * 视频评论治理：对齐 Core `VideoAdminController` 的 comments 组。
 * 状态只有 normal / hidden 两态（`POST comments/{id}/status`），置顶是独立开关（`PUT comments/{id}/top`），
 * 删除会连带子回复一起没（Core 按 Id==id || ParentId==id 删），所以列表里看不到"回复数"的维护入口。
 * 弹幕在 Core 是按视频归属的独立资源，放在视频管理页的从表里，不与评论混排。
 */
Ext.define('Hui.view.video.Comment', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.video-comment',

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
        var me = this;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '评论内容 / 账号 / 昵称',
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
                    data: [{ value: '', text: '全部状态' }, { value: 'normal', text: '正常' }, { value: 'hidden', text: '已隐藏' }]
                },
                value: ''
            }),
            S_OnlyTop = Ext.create('Ext.form.field.Checkbox', {
                boxLabel: '只看置顶',
                hideLabel: true
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                status: S_Status.getValue() || '',
                onlyTop: S_OnlyTop.getValue() ? 'true' : ''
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
            fields: ['id', 'videoId', 'videoTitle', 'authorId', 'authorName', 'content',
                'likeCount', 'replyCount', 'isTop', 'status', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/video/comments'),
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
                text: '评论内容',
                dataIndex: 'content',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '所属视频',
                dataIndex: 'videoTitle',
                width: 200,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '评论人',
                dataIndex: 'authorName',
                width: 110,
                renderer: Hui.util.GridCrud.qtip
            }, {
                xtype: 'numbercolumn',
                text: '点赞',
                dataIndex: 'likeCount',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                xtype: 'numbercolumn',
                text: '回复',
                dataIndex: 'replyCount',
                width: 62,
                align: 'right',
                format: '0'
            }, {
                text: '置顶',
                dataIndex: 'isTop',
                width: 62,
                align: 'center',
                renderer: function (value) {
                    return value ? '<span class="hui-tag hui-tag-ok">置顶</span>' : '<span class="hui-cell-sub">—</span>';
                }
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 'normal' ? 'hui-tag-ok">正常' : 'hui-tag-off">已隐藏') + '</span>';
                }
            }, {
                text: '时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: dateText
            }, {
                text: '操作',
                width: 158,
                menuDisabled: true,
                renderer: function (value, meta, record) {
                    var links = [record.get('isTop')
                        ? '<a class="hui-link" data-act="untop">取消置顶</a>'
                        : '<a class="hui-link" data-act="top">置顶</a>'];

                    links.push(record.get('status') === 'hidden'
                        ? '<a class="hui-link" data-act="show">恢复</a>'
                        : '<a class="hui-link" data-act="hide">隐藏</a>');
                    links.push('<a class="hui-link" data-act="delete">删除</a>');
                    return links.join('<span class="hui-col-sep">|</span>');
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
            S_OnlyTop.setValue(false);
            Search();
        }

        // 三个写端点在 Core 是 200 + data:null（不再返回 204），成功只以 Api 的 Promise resolve 为准
        function request(url, method, data, doneText) {
            Hui.util.Api.request({ url: url, method: method, data: data }).then(function () {
                Ext.toast(doneText);
                ReloadGrid();
            }).catch(function (error) {
                Ext.toast(error.title || '操作失败 (' + error.status + ')');
            });
        }

        function setTop(record, isTop) {
            request('admin/video/comments/' + record.get('id') + '/top', 'PUT',
                { isTop: isTop }, isTop ? '已置顶' : '已取消置顶');
        }

        function setStatus(record, status) {
            request('admin/video/comments/' + record.get('id') + '/status', 'POST',
                { status: status }, status === 'hidden' ? '已隐藏' : '已恢复');
        }

        function removeComment(record) {
            Ext.Msg.confirm('删除评论',
                '确定删除这条评论？' + (record.get('replyCount') > 0
                    ? '它的 ' + record.get('replyCount') + ' 条回复会一并删除。' : ''),
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    request('admin/video/comments/' + record.get('id'), 'DELETE', undefined, '评论已删除');
                });
        }

        // 操作列是文字链接，按 data-act 分派（actioncolumn 在本版本不渲染纯文字项）
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            switch (target.getAttribute('data-act')) {
                case 'top':
                    setTop(record, true);
                    break;
                case 'untop':
                    setTop(record, false);
                    break;
                case 'hide':
                    setStatus(record, 'hidden');
                    break;
                case 'show':
                    setStatus(record, 'normal');
                    break;
                case 'delete':
                    removeComment(record);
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
            items: [S_Keyword, S_Status, S_OnlyTop, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);
    }
});
