/**
 * 系统通知：Core 的 `admin/system/notifications` 管理端只有分页查询与群发两件事，
 * 标记已读与删除只在用户端，所以这里不出"已读/删除"入口。点对点按接收人展示，广播只展示一条主体记录。
 */
Ext.define('Hui.view.sys.Notification', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-notification',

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
        'Ext.form.field.Date',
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
                width: 210,
                emptyText: '标题 / 正文 / 接收人',
                selectOnFocus: true
            }),
            S_Receiver = Hui.util.UserNames.combo({
                width: 170,
                emptyText: '全部接收人'
            }),
            S_StartAt = Ext.create('Ext.form.field.Date', {
                width: 138,
                format: 'Y-m-d',
                emptyText: '起始日期'
            }),
            S_EndAt = Ext.create('Ext.form.field.Date', {
                width: 138,
                format: 'Y-m-d',
                emptyText: '结束日期'
            });

        // 日期字段选的是当天零点，结束日期要覆盖到当日末尾，否则查不到当天发的
        function rangeValue(field, isEnd) {
            var value = field.getValue();

            if (!value) {
                return '';
            }
            return (isEnd ? new Date(value.getTime() + 86399999) : value).toISOString();
        }

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                userId: S_Receiver.getValue() || '',
                from: rangeValue(S_StartAt, false),
                to: rangeValue(S_EndAt, true)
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
        // 服务端分页只认 pageIndex/pageSize，不支持客户端排序，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'userId', 'userName', 'isBroadcast', 'title', 'content', 'isRead', 'readAt', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/notifications'),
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
                text: '发送时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: dateText
            }, {
                text: '接收人',
                dataIndex: 'userName',
                width: 120,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '标题',
                dataIndex: 'title',
                width: 240,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '正文',
                dataIndex: 'content',
                flex: 1,
                renderer: function (value, metaData) {
                    Hui.util.GridCrud.qtip(value, metaData);
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                }
            }, {
                text: '状态',
                dataIndex: 'isRead',
                width: 80,
                renderer: function (value, meta, record) {
                    if (record.get('isBroadcast')) {
                        return '<span class="hui-tag hui-tag-info">广播</span>';
                    }
                    return '<span class="hui-tag ' + (value ? 'hui-tag-off">已读' : 'hui-tag-ok">未读') + '</span>';
                }
            }, {
                text: '读取时间',
                dataIndex: 'readAt',
                width: 150,
                renderer: function (value, meta, record) {
                    return record.get('isBroadcast') ? '—' : dateText(value);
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
            S_Receiver.reset();
            S_StartAt.reset();
            S_EndAt.reset();
            Search();
        }

        function openSender() {
            var form = Ext.create({
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    anchor: '100%',
                    labelWidth: 72,
                    msgTarget: 'under'
                },
                items: [{
                    xtype: 'combo',
                    name: 'userId',
                    fieldLabel: '接收人',
                    store: S_Receiver.getStore(),
                    displayField: 'text',
                    valueField: 'value',
                    queryMode: 'local',
                    anyMatch: true,
                    forceSelection: true,
                    emptyText: '留空发送给全部启用用户'
                }, {
                    xtype: 'textfield',
                    name: 'title',
                    fieldLabel: '标题',
                    allowBlank: false,
                    blankText: '请输入标题',
                    maxLength: 200,
                    emptyText: '最多 200 字'
                }, {
                    xtype: 'textareafield',
                    name: 'content',
                    fieldLabel: '正文',
                    height: 96,
                    maxLength: 500,
                    emptyText: '可留空，最多 500 字'
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '发送系统通知',
                width: 520,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '发送',
                    handler: function (button) {
                        var basic = form.getForm(), values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('发送中...');
                        Hui.util.Api.request({
                            url: 'admin/system/notifications',
                            method: 'POST',
                            data: {
                                userId: values.userId || null,
                                title: (values.title || '').trim(),
                                content: (values.content || '').trim() || null
                            }
                        }).then(function (count) {
                            win.close();
                            // Core 无人可发时返回 0 而不是报错，这里把两种结果分开说
                            Ext.toast(count ? '已发送给 ' + count + ' 人' : '没有可发送的接收人');
                            Search();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('发送');
                            Ext.toast(error.title || '发送失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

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
            sendBtn = Ext.create('Ext.button.Button', {
                text: '发送',
                iconCls: 'x-fa fa-paper-plane',
                ui: 'default-toolbar',
                handler: openSender
            });
        //#endregion

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Receiver, S_StartAt, S_EndAt, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: [sendBtn]
            }]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            Hui.util.UserNames.fillCombo(S_Receiver);
        }, me, { single: true });
    }
});
