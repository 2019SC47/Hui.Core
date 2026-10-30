/**
 * 小说评论治理：对齐 Core `LiteratureAdminController` 的 comments 组。
 * 状态取值按代码：1 正常、2 已隐藏（用户端只列 `Status == 1`，`LiteratureStatuses` 的 Draft=0 不是评论的正常态）。
 * `POST comments/{id}/status` 取值只接受 1 正常 / 2 已隐藏（`LiteratureCommentStatuses.IsValid`），不要求理由，所以页面不出"处置原因"输入框。
 * 该端点要 `literature.audit`，菜单与查询只要 `literature.manage`，所以操作列按 audit 码门控。
 * Core 没有评论删除与置顶端点（置顶是用户端作者能力），页面因此只有隐藏/恢复两个动作，操作列不造假入口。
 * 作品与章节的状态流转是另外两组端点（works/{id}/status、chapters/{id}/status，都要求理由），不在本页。
 */
Ext.define('Hui.view.literature.Comment', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.literature-comment',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.util.UserNames',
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
            // Core 的两个查询 DTO 都不排序，服务端固定 CreatedAt desc，所以列排序关闭
            statusMap = {1: {text: '正常', cls: 'hui-tag-ok'}, 2: {text: '已隐藏', cls: 'hui-tag-off'}};

        //#region 查询控件
        var S_Work = Ext.create('Ext.form.field.ComboBox', {
                width: 200,
                emptyText: '全部作品',
                editable: false,
                queryMode: 'local',
                displayField: 'name',
                valueField: 'id',
                store: {
                    fields: ['id', 'name'],
                    data: []
                },
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部状态' }, { value: '1', text: '正常' }, { value: '2', text: '已隐藏' }]
                },
                value: ''
            }),
            S_User = Hui.util.UserNames.combo({
                width: 190,
                emptyText: '全部评论人'
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '评论内容',
                selectOnFocus: true
            });

        function GetSearch() {
            return {
                workId: S_Work.getValue() || '',
                status: S_Status.getValue() || '',
                userId: S_User.getValue() || '',
                keyword: (S_Keyword.getValue() || '').trim()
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
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 50,
            fields: ['id', 'workId', 'workTitle', 'chapterId', 'chapterTitle', 'userId', 'userAccount',
                'userName', 'content', 'likeCount', 'replyCount', 'isTop', 'status', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/literature/comments'),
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

        function statusText(value) {
            var item = statusMap[value];

            // 写入侧已按 LiteratureCommentStatuses 限定 1/2，加守卫之前的历史行仍可能是第三种码，按原码显示不当成正常
            return item ? '<span class="hui-tag ' + item.cls + '">' + item.text + '</span>' +
                '<span class="hui-cell-sub"> ' + value + '</span>' :
                '<span class="hui-tag hui-tag-off">未知状态</span><span class="hui-cell-sub"> ' + value + '</span>';
        }

        function can(code) {
            return !!(window.AppPermissions && window.AppPermissions.can(code));
        }

        function userText(value, meta, record) {
            var account = record.get('userAccount');

            // 评论人账号已删除时 Core 的 UserName 回 GUID、UserAccount 为空串
            return Ext.String.htmlEncode(account && account !== record.get('userName')
                ? record.get('userName') + '（' + account + '）' : record.get('userName'));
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
                text: '所属作品',
                dataIndex: 'workTitle',
                width: 160,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '章节',
                dataIndex: 'chapterTitle',
                width: 150,
                // 作品级评论没有章节；章节行被删过时 Core 也只给 null
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">作品级</span>';
                })
            }, {
                text: '评论人',
                dataIndex: 'userName',
                width: 150,
                renderer: userText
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
                width: 104,
                renderer: statusText
            }, {
                text: '时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: dateText
            }, {
                text: '操作',
                width: 88,
                menuDisabled: true,
                renderer: function (value, meta, record) {
                    // 隐藏/恢复是 literature.audit（110 只给 SYSTEM_ADMIN、CONTENT_ADMIN），没有该码的角色点了只拿到 403，就不出链接
                    if (!can('literature.audit')) {
                        return '<span class="hui-cell-sub">无治理权限</span>';
                    }
                    return record.get('status') === 1
                        ? '<a class="hui-link" data-act="hide">隐藏</a>'
                        : '<a class="hui-link" data-act="show">恢复</a>';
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
            S_Work.reset();
            S_Status.reset();
            S_User.reset();
            S_Keyword.reset();
            Search();
        }

        // 处置在途时忽略重复点击；隐藏/恢复是幂等状态写，连点会多发请求并重复刷新列表
        var statusActingId = null;

        // Core 的成功是 200 + data:null，成功只以 Promise resolve 为准
        function setStatus(record, status) {
            if (statusActingId) {
                return;
            }
            statusActingId = record.get('id');
            Hui.util.Api.request({
                url: 'admin/literature/comments/' + statusActingId + '/status',
                method: 'POST',
                data: { status: status }
            }).then(function () {
                Ext.toast(status === 2 ? '评论已隐藏，用户端不再返回这条' : '评论已恢复正常');
                ReloadGrid();
            }).catch(function (error) {
                Ext.toast(error.title || '处置失败 (' + error.status + ')');
            }).finally(function () {
                statusActingId = null;
            });
        }

        // 操作列是文字链接，按 data-act 分派（actioncolumn 在本版本不渲染纯文字项）
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'hide') {
                setStatus(record, 2);
            } else if (target.getAttribute('data-act') === 'show') {
                setStatus(record, 1);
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
            }),
            reloadBtn = Ext.create('Ext.button.Button', {
                text: '重载',
                iconCls: 'x-fa fa-sync',
                ui: 'default-toolbar',
                handler: ReloadGrid
            });

        // 作品候选：Core 没有"评论可选作品"专用端点，借 works 查询拉一页
        function loadWorks() {
            return Hui.util.Api.request({
                url: 'admin/literature/works?pageIndex=1&pageSize=100',
                method: 'GET'
            }).then(function (result) {
                S_Work.getStore().loadData(Ext.Array.map(result.items || [], function (work) {
                    return { id: work.id, name: work.title + '（' + work.categoryName + '）' };
                }), false);
            });
        }
        //#endregion

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Work, S_Status, S_User, S_Keyword, searchBtn, resetBtn, '->', reloadBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);

        // 主表不自动加载；作品与评论人候选是查询条依赖，渲染后各拉一次
        me.on('afterRender', function () {
            if (!S_Work.getStore().count()) {
                loadWorks().catch(function (error) {
                    Ext.toast(error.title || '作品候选加载失败 (' + error.status + ')');
                });
            }
            Hui.util.UserNames.fillCombo(S_User);
        });
    }
});
