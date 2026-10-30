/**
 * 服务台管理端工作台：工单分页、详情与处理记录、指派、登记处理。
 * 契约 Core ServiceDeskAdminController（api/v1/admin/service-desk，权限 servicedesk.manage，组织/操作者取 Token 声明）：
 * 状态只有 OPEN/ASSIGNED/PROCESSING；指派把 OPEN 推到 ASSIGNED，登记处理要求非 OPEN 并推到 PROCESSING；
 * 两个命令都带 commandId + expectedRevision 做幂等与条件更新，同命令同内容重放返回原结果。
 * 本片没有关闭与申请人确认，因此页面不提供"关闭/完成"入口，也不复用 OA 审批状态。
 */
Ext.define('Hui.view.servicedesk.ServiceRequest', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.servicedesk-service-request',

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
            STATUS_TEXT = {OPEN: '待指派', ASSIGNED: '已指派', PROCESSING: '处理中'},
            detailToken = 0,
            currentDetail = null;

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        function statusTag(value) {
            var cls = value === 'OPEN' ? 'hui-tag-warn' : (value === 'PROCESSING' ? 'hui-tag-ok' : '');

            return '<span class="hui-tag ' + cls + '">' + Ext.String.htmlEncode(STATUS_TEXT[value] || value || '—') + '</span>';
        }

        function newCommandId() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (char) {
                var random = Math.random() * 16 | 0,
                    value = char === 'x' ? random : (random & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 240,
                emptyText: '工单标题',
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
                    data: [
                        {value: '', text: '全部状态'},
                        {value: 'OPEN', text: '待指派'},
                        {value: 'ASSIGNED', text: '已指派'},
                        {value: 'PROCESSING', text: '处理中'}
                    ]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                status: S_Status.getValue() || ''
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

        //#region 工单列表
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 20,
            fields: ['id', 'title', 'description', 'status', 'requesterUserId', 'requesterName',
                'assigneeUserId', 'assigneeName', 'revision', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/service-desk/requests'),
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
                beforeload: function (store) {
                    var search = GetSearch();

                    // status 为空表示全部，不发空串，避免落到服务端状态校验
                    delete store.proxy.extraParams.status;
                    if (search.status) {
                        store.proxy.extraParams.status = search.status;
                    }
                    store.proxy.extraParams.keyword = search.keyword;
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

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载服务工单',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '工单标题', dataIndex: 'title', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '状态', dataIndex: 'status', width: 90, align: 'center', renderer: statusTag
            }, {
                text: '申请人', dataIndex: 'requesterName', width: 110, renderer: textOrDash
            }, {
                text: '处理人', dataIndex: 'assigneeName', width: 110, renderer: textOrDash
            }, {
                text: '申请时间', dataIndex: 'createdAt', width: 140, renderer: formatTime
            }, {
                text: '更新时间', dataIndex: 'updatedAt', width: 140, renderer: formatTime
            }, {
                text: '版本', dataIndex: 'revision', width: 60, align: 'center'
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 处理记录
        var notesStore = Ext.create('Ext.data.JsonStore', {
            pageSize: 10,
            fields: ['id', 'kind', 'content', 'assigneeUserId', 'requestRevision', 'createdBy',
                'createdByName', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/service-desk/requests/00000000-0000-0000-0000-000000000000/notes'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
            }
        });

        var notesGrid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            flex: 1,
            sortableColumns: false,
            store: notesStore,
            viewConfig: {deferEmptyText: false, emptyText: '暂无处理记录', stripeRows: true, enableTextSelection: true},
            columns: [{
                text: '时间', dataIndex: 'createdAt', width: 140, renderer: formatTime
            }, {
                text: '类型', dataIndex: 'kind', width: 80, align: 'center',
                renderer: function (value) {
                    return value === 'assign' ? '指派' : (value === 'handle' ? '处理' : textOrDash(value));
                }
            }, {
                text: '内容', dataIndex: 'content', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '操作人', dataIndex: 'createdByName', width: 110, renderer: textOrDash
            }, {
                text: '工单版本', dataIndex: 'requestRevision', width: 80, align: 'center'
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 详情区
        var detailHtml = Ext.create('Ext.Component', {
                cls: 'hui-detail-summary',
                padding: '8 12',
                html: '<span class="hui-cell-sub">左侧选择工单后显示详情与处理记录</span>'
            }),
            assignBtn = Ext.create('Ext.button.Button', {
                text: '指派处理人',
                iconCls: 'x-fa fa-user-check',
                ui: 'default-toolbar',
                disabled: true,
                handler: function () {
                    openAssign();
                }
            }),
            handleBtn = Ext.create('Ext.button.Button', {
                text: '登记处理',
                iconCls: 'x-fa fa-pen',
                ui: 'default-toolbar',
                disabled: true,
                handler: function () {
                    openNote();
                }
            }),
            refreshBtn = Ext.create('Ext.button.Button', {
                text: '刷新',
                iconCls: 'x-fa fa-sync',
                ui: 'default-toolbar',
                disabled: true,
                handler: function () {
                    if (currentDetail) {
                        loadDetail(currentDetail.id);
                    }
                }
            });

        var detailPanel = Ext.create('Ext.panel.Panel', {
            cls: 'hui-grid-card',
            border: false,
            height: 320,
            hidden: true,
            layout: {
                type: 'vbox',
                align: 'stretch'
            },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                items: [assignBtn, handleBtn, '->', refreshBtn]
            }],
            items: [detailHtml, notesGrid]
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
            Search();
        }

        function renderDetail(detail) {
            detailHtml.setHtml(
                '<div class="hui-detail-title">' + Ext.String.htmlEncode(detail.title) + '　' + statusTag(detail.status) + '</div>' +
                '<div class="hui-detail-meta">申请人 ' + textOrDash(detail.requesterName) +
                '　处理人 ' + textOrDash(detail.assigneeName) +
                '　版本 ' + detail.revision +
                '　申请 ' + formatTime(detail.createdAt) +
                '　更新 ' + formatTime(detail.updatedAt) + '</div>' +
                (detail.description
                    ? '<div class="hui-detail-desc">' + Ext.String.htmlEncode(detail.description) + '</div>'
                    : '')
            );
        }

        function applyDetailState(detail) {
            currentDetail = detail;
            assignBtn.setDisabled(false);
            refreshBtn.setDisabled(false);
            // OPEN 时登记处理会被服务端拒绝，先禁用并给原因，避免无意义提交
            handleBtn.setDisabled(detail.status === 'OPEN');
            handleBtn.setTooltip(detail.status === 'OPEN' ? '请先指派处理人' : '');
        }

        function loadDetail(id) {
            var token = ++detailToken;

            Hui.util.Api.request({url: 'admin/service-desk/requests/' + id}).then(function (detail) {
                // 快速切换工单时，旧详情不能覆盖当前选择
                if (token !== detailToken) {
                    return;
                }
                detailPanel.show();
                renderDetail(detail);
                applyDetailState(detail);
                notesStore.getProxy().setUrl(Hui.util.Api.absUrl('admin/service-desk/requests/' + id + '/notes'));
                notesStore.loadPage(1);
            }, function (error) {
                if (token !== detailToken) {
                    return;
                }
                currentDetail = null;
                assignBtn.setDisabled(true);
                handleBtn.setDisabled(true);
                refreshBtn.setDisabled(true);
                Ext.toast(error.title || '加载工单详情失败 (' + error.status + ')');
            });
        }

        function refreshAfterCommand() {
            ReloadGrid();
            if (currentDetail) {
                loadDetail(currentDetail.id);
            }
        }

        function createHandlerStore() {
            return Ext.create('Ext.data.JsonStore', {
                pageSize: 20,
                fields: ['userId', 'employeeNo', 'name'],
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl('admin/service-desk/handlers/options'),
                    pageParam: 'pageIndex',
                    startParam: null,
                    limitParam: 'pageSize',
                    sortParam: null,
                    directionParam: null,
                    groupParam: null,
                    noCache: true,
                    reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
                }
            });
        }

        function openAssign() {
            if (!currentDetail) {
                return;
            }
            // 指派按版本条件更新，必须用详情实查的 revision，不能用列表行的旧版本
            Hui.util.Api.request({url: 'admin/service-desk/requests/' + currentDetail.id}).then(function (detail) {
                buildAssignWindow(detail);
            }, function (error) {
                Ext.toast(error.title || '加载工单详情失败 (' + error.status + ')');
            });
        }

        function buildAssignWindow(detail) {
            var commandId = newCommandId(),
                inFlight = false,
                form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 88, msgTarget: 'under'},
                    items: [{
                        xtype: 'combobox',
                        name: 'assigneeUserId',
                        fieldLabel: '处理人',
                        allowBlank: false,
                        forceSelection: true,
                        typeAhead: false,
                        queryMode: 'remote',
                        queryParam: 'keyword',
                        minChars: 0,
                        queryDelay: 250,
                        displayField: 'name',
                        valueField: 'userId',
                        store: createHandlerStore(),
                        listConfig: {
                            getInnerTpl: function () {
                                return '<div>{name}<span class="hui-cell-sub">　{employeeNo}</span></div>';
                            }
                        },
                        blankText: '请选择在职处理人'
                    }, {
                        xtype: 'textarea',
                        name: 'content',
                        fieldLabel: '指派说明',
                        allowBlank: false,
                        maxLength: 2000,
                        height: 110,
                        blankText: '请填写指派说明'
                    }]
                }),
                win = Ext.create('Ext.window.Window', {
                    title: '指派处理人 · ' + Ext.String.htmlEncode(detail.title),
                    width: 520,
                    modal: true,
                    constrain: true,
                    layout: 'fit',
                    items: [form],
                    buttons: [{
                        text: '取消',
                        handler: function () {
                            win.close();
                        }
                    }, {
                        text: '确定',
                        handler: function (button) {
                            var basic = form.getForm();

                            if (!basic.isValid() || inFlight) {
                                return;
                            }
                            inFlight = true;
                            button.setDisabled(true).setText('提交中...');
                            Hui.util.Api.request({
                                url: 'admin/service-desk/requests/' + detail.id + '/assign',
                                method: 'POST',
                                data: {
                                    commandId: commandId,
                                    expectedRevision: detail.revision,
                                    assigneeUserId: basic.getValues().assigneeUserId,
                                    content: (basic.getValues().content || '').trim()
                                }
                            }).then(function (result) {
                                Ext.toast(result.replayed ? '该指派已提交过，结果已重放' : '指派成功');
                                win.close();
                                refreshAfterCommand();
                            }).catch(function (error) {
                                // 失败保留 commandId，用户原样重试时服务端可重放识别，不会重复写记录
                                inFlight = false;
                                button.setDisabled(false).setText('确定');
                                Ext.toast(error.title || '指派失败 (' + error.status + ')');
                            });
                        }
                    }]
                });

            win.show();
        }

        function openNote() {
            if (!currentDetail) {
                return;
            }
            Hui.util.Api.request({url: 'admin/service-desk/requests/' + currentDetail.id}).then(function (detail) {
                if (detail.status === 'OPEN') {
                    Ext.toast('请先指派处理人');
                    loadDetail(detail.id);
                    return;
                }
                buildNoteWindow(detail);
            }, function (error) {
                Ext.toast(error.title || '加载工单详情失败 (' + error.status + ')');
            });
        }

        function buildNoteWindow(detail) {
            var commandId = newCommandId(),
                inFlight = false,
                form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 88, msgTarget: 'under'},
                    items: [{
                        xtype: 'textarea',
                        name: 'content',
                        fieldLabel: '处理说明',
                        allowBlank: false,
                        maxLength: 2000,
                        height: 130,
                        blankText: '请填写处理说明'
                    }]
                }),
                win = Ext.create('Ext.window.Window', {
                    title: '登记处理 · ' + Ext.String.htmlEncode(detail.title),
                    width: 520,
                    modal: true,
                    constrain: true,
                    layout: 'fit',
                    items: [form],
                    buttons: [{
                        text: '取消',
                        handler: function () {
                            win.close();
                        }
                    }, {
                        text: '确定',
                        handler: function (button) {
                            var basic = form.getForm();

                            if (!basic.isValid() || inFlight) {
                                return;
                            }
                            inFlight = true;
                            button.setDisabled(true).setText('提交中...');
                            Hui.util.Api.request({
                                url: 'admin/service-desk/requests/' + detail.id + '/notes',
                                method: 'POST',
                                data: {
                                    commandId: commandId,
                                    expectedRevision: detail.revision,
                                    content: (basic.getValues().content || '').trim()
                                }
                            }).then(function (result) {
                                Ext.toast(result.replayed ? '该处理记录已提交过，结果已重放' : '处理已登记');
                                win.close();
                                refreshAfterCommand();
                            }).catch(function (error) {
                                inFlight = false;
                                button.setDisabled(false).setText('确定');
                                Ext.toast(error.title || '登记处理失败 (' + error.status + ')');
                            });
                        }
                    }]
                });

            win.show();
        }
        //#endregion

        //#region 工具条与主面板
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

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Status, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }, detailPanel];

        m_grid.on('rowclick', function (grid, record) {
            loadDetail(record.get('id'));
        });

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!m_store.getCount()) {
                Search();
            }
        });
    }
});
