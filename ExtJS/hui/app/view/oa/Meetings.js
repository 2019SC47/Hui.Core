/**
 * 会议管理：查询条 + 主表（服务端分页）+ 只读详情弹窗（含处置记录）+ 取消动作。
 * 字段与 Core 的 OaMeetingAdminDto / OaMeetingActionDto / CancelOaMeetingAdminInput 对齐。
 * 管理端只有 list/detail/cancel/actions——会议创建与编辑属用户端 OaService，不在本页。
 * 组织者/成员/操作人 DTO 只给 GUID，靠候选拉 sys/users 与 oa/meeting-rooms 回显（同 ERP 靠 map 回显口径）。
 * 取消走 CommandId + ExpectedRevision 乐观并发，且原因必填；只有 Scheduled(0) 可取消。
 */
Ext.define('Hui.view.oa.Meetings', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-meetings',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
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
            roomMap = {},
            roomCandidates = [],
            userMap = {};

        var STATUS_TEXT = {
            0: '待安排',
            1: '已取消',
            2: '已完成'
        };

        function statusClass(value) {
            return value === 2 ? 'hui-tag-ok' : value === 1 ? 'hui-tag-off' : 'hui-tag-warn';
        }

        function renderStatus(value) {
            return '<span class="hui-tag ' + statusClass(value) + '">' +
                Ext.String.htmlEncode(STATUS_TEXT[value] || '—') + '</span>';
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function roomText(value) {
            return roomMap[value] ? Ext.String.htmlEncode(roomMap[value]) : '—';
        }

        function userText(value) {
            return userMap[value] ? Ext.String.htmlEncode(userMap[value]) : '<span class="hui-cell-sub">（未知）</span>';
        }

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        //#region 查询控件
        // meetings 列表按 roomId + organizerUserId + status + from/to + keyword（标题）过滤（OaMeetingAdminQuery），无 org 作用域
        var S_Room = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部会议室'}]},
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
                    data: [{value: '', text: '全部状态'}, {value: '0', text: STATUS_TEXT[0]},
                        {value: '1', text: STATUS_TEXT[1]}, {value: '2', text: STATUS_TEXT[2]}]
                },
                value: ''
            }),
            S_Keyword = Ext.create('Ext.form.field.Text', {
                width: 180,
                emptyText: '标题关键字',
                enableKeyEvents: true,
                listeners: {
                    keyup: function (field, e) {
                        if (e.getKey() === e.ENTER) {
                            Search();
                        }
                    }
                }
            }),
            S_From = Ext.create('Ext.form.field.Date', {
                width: 130,
                fieldLabel: '起',
                labelWidth: 22,
                format: 'Y-m-d',
                submitFormat: 'Y-m-d',
                emptyText: '开始晚于'
            }),
            S_To = Ext.create('Ext.form.field.Date', {
                width: 130,
                fieldLabel: '止',
                labelWidth: 22,
                format: 'Y-m-d',
                submitFormat: 'Y-m-d',
                emptyText: '结束早于'
            });

        function GetSearch() {
            return {
                roomId: S_Room.getValue() || '',
                status: S_Status.getValue() || '',
                keyword: S_Keyword.getValue() || '',
                from: Ext.isEmpty(S_From.getValue()) ? '' : Ext.Date.format(S_From.getValue(), 'Y-m-d'),
                to: Ext.isEmpty(S_To.getValue()) ? '' : Ext.Date.format(S_To.getValue(), 'Y-m-d')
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
            pageSize: 20,
            fields: ['id', 'title', 'organizerUserId', 'roomId', 'startAt', 'endAt', 'status', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/meetings'),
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
                    showLoadError(Hui.util.Api.buildError(operation.getResponse()));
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
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '会议标题',
                dataIndex: 'title',
                width: 200
            }, {
                text: '会议室',
                dataIndex: 'roomId',
                width: 150,
                renderer: roomText
            }, {
                text: '组织者',
                dataIndex: 'organizerUserId',
                width: 120,
                renderer: userText
            }, {
                text: '开始',
                dataIndex: 'startAt',
                width: 150,
                renderer: fmtDateTime
            }, {
                text: '结束',
                dataIndex: 'endAt',
                width: 150,
                renderer: fmtDateTime
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: renderStatus
            }, {
                text: '版本',
                dataIndex: 'revision',
                width: 60,
                align: 'center'
            }, {
                text: '操作', width: 110, menuDisabled: true,
                renderer: function (value, meta, record) {
                    return record.get('status') === 0
                        ? '<a class="hui-link" data-act="cancel">取消</a><span class="hui-col-sep">|</span>' +
                            '<a class="hui-link" data-act="detail">详情</a>'
                        : '<a class="hui-link" data-act="detail">详情</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 各种方法
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
            m_grid.getView().refresh();
        }

        function Reset() {
            S_Room.setValue('');
            S_Status.setValue('');
            S_Keyword.setValue('');
            S_From.setValue(null);
            S_To.setValue(null);
            Search();
        }

        // 候选一次拉齐：会议室回显 + 会议筛选，成员/组织者/操作人靠 sys/users 回显
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/oa/meeting-rooms'}),
                Hui.util.Api.request({url: 'admin/system/users?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var rooms = results[0] || [],
                    userRows = (results[1] && results[1].items) || [];

                roomMap = {};
                roomCandidates = [{value: '', text: '全部会议室'}];
                Ext.each(rooms, function (item) {
                    var text = item.name + '（' + item.location + '）';

                    roomMap[item.id] = text;
                    roomCandidates.push({value: item.id, text: text});
                });
                S_Room.getStore().loadData(roomCandidates);

                userMap = {};
                Ext.each(userRows, function (item) {
                    userMap[item.id] = item.name || item.account;
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与筛选下拉，主表照常浏览
            });
        }

        // 详情：只读单头 + 成员 + 处置记录；处置记录取 actions 端点，缺失会议服务端 403「会议不存在。」
        function openDetail(record) {
            var actionStore = Ext.create('Ext.data.JsonStore', {
                fields: ['operatorUserId', 'reason', 'occurredAt']
            });

            var head = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                border: false,
                defaults: {xtype: 'displayfield', width: 360},
                items: [
                    {name: 'title', fieldLabel: '会议标题'},
                    {name: 'room', fieldLabel: '会议室'},
                    {name: 'organizer', fieldLabel: '组织者'},
                    {name: 'period', fieldLabel: '时间'},
                    {name: 'status', fieldLabel: '状态'},
                    {name: 'revision', fieldLabel: '版本'},
                    {name: 'members', fieldLabel: '成员', width: 520},
                    {name: 'description', fieldLabel: '说明', width: 520},
                    {name: 'minutes', fieldLabel: '纪要', width: 520}
                ]
            });

            var actionGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                title: '处置记录',
                flex: 1,
                store: actionStore,
                viewConfig: {
                    emptyText: '该会议暂无处置记录',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '操作人',
                    dataIndex: 'operatorUserId',
                    width: 130,
                    renderer: userText
                }, {
                    text: '原因',
                    dataIndex: 'reason',
                    flex: 1
                }, {
                    text: '时间',
                    dataIndex: 'occurredAt',
                    width: 150,
                    renderer: fmtDateTime
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '会议详情 · ' + record.get('title'),
                width: 720,
                height: 520,
                modal: true,
                constrain: true,
                layout: {type: 'vbox', align: 'stretch'},
                items: [head, actionGrid],
                buttons: [{
                    text: '关闭',
                    handler: function () {
                        win.close();
                    }
                }]
            });

            win.setLoading(true);
            Promise.all([
                Hui.util.Api.request({url: 'admin/oa/meetings/' + record.get('id'), method: 'GET'}),
                Hui.util.Api.request({url: 'admin/oa/meetings/' + record.get('id') + '/actions', method: 'GET'})
            ]).then(function (results) {
                var detail = results[0],
                    actions = results[1] || [];

                head.getForm().setValues({
                    title: detail.title,
                    room: roomMap[detail.roomId] || '—',
                    organizer: userMap[detail.organizerUserId] || '（未知）',
                    period: fmtDateTime(detail.startAt) + ' ~ ' + fmtDateTime(detail.endAt),
                    status: STATUS_TEXT[detail.status] || '—',
                    revision: String(detail.revision),
                    members: (detail.memberIds || []).map(function (id) {
                        return userMap[id] || '（未知）';
                    }).join('、') || '—',
                    description: detail.description || '—',
                    minutes: detail.minutes || '—'
                });
                Ext.each(actions, function (item) {
                    actionStore.add(Ext.create('Ext.data.Model', {
                        operatorUserId: item.operatorUserId, reason: item.reason, occurredAt: item.occurredAt
                    }));
                });
                win.setLoading(false);
            }).catch(function (error) {
                win.setLoading(false);
                Ext.toast(error.title || '会议加载失败 (' + error.status + ')');
            });

            win.show();
        }

        // 取消：原因必填 → 提交 {commandId, expectedRevision, reason}；只有 Scheduled 行给此入口
        function openCancel(record) {
            var form = Ext.create('Ext.form.Panel', {
                bodyPadding: 12,
                border: false,
                defaults: {msgTarget: 'under'},
                items: [{
                    xtype: 'textareafield',
                    name: 'reason',
                    fieldLabel: '取消原因',
                    labelAlign: 'top',
                    width: 460,
                    grow: true,
                    growMax: 140,
                    allowBlank: false,
                    blankText: '取消原因不能为空',
                    maxLength: 500
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '取消会议 · ' + record.get('title'),
                modal: true,
                constrain: true,
                resizable: false,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '关闭',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '确认取消',
                    handler: function (button) {
                        var values = form.getForm().getValues(),
                            reason = (values.reason || '').trim();

                        if (!reason) {
                            Ext.toast('取消原因不能为空');
                            return;
                        }
                        button.setDisabled(true).setText('提交中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/meetings/' + record.get('id') + '/cancel',
                            method: 'POST',
                            data: {commandId: newGuid(), expectedRevision: record.get('revision'), reason: reason}
                        }).then(function () {
                            Ext.toast('已取消');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确认取消');
                            Ext.toast(error.title || '取消失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'detail') {
                openDetail(record);
            } else if (target.getAttribute('data-act') === 'cancel') {
                openCancel(record);
            }
        });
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
            items: [S_Room, S_Status, S_Keyword, S_From, S_To, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            loadSources();
        });
    }
});
