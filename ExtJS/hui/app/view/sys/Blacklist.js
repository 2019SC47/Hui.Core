/**
 * 黑名单：Core 的 blacklist 是服务端分页（pageIndex/pageSize + type/enabled），保存一次一条。
 * 类型只有 user / ip / device 三种（`BlacklistTypes`）：user 挂用户、另两种填值，所以用弹窗而不是行内编辑。
 * 页面范式照本项目 `sys/Employee.js`：查询条 + 表格卡 + 新增/编辑弹窗，首屏不自动加载。
 */
Ext.define('Hui.view.sys.Blacklist', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-blacklist',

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
        'Ext.form.field.Date',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            users = [],
            typeText = { user: '用户', ip: 'IP', device: '设备' };

        //#region 查询控件
        var S_Type = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [
                        { value: '', text: '全部类型' },
                        { value: 'user', text: '用户' },
                        { value: 'ip', text: 'IP' },
                        { value: 'device', text: '设备' }
                    ]
                },
                value: ''
            }),
            S_Enabled = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部状态' }, { value: 'true', text: '生效中' }, { value: 'false', text: '已停用' }]
                },
                value: ''
            });

        function GetSearch() {
            return {
                type: S_Type.getValue() || '',
                enabled: S_Enabled.getValue() || ''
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
            fields: ['id', 'type', 'userId', 'value', 'reason', 'expiresAt', 'enabled', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/blacklist'),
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

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '点"新增"拉黑用户、IP 或设备',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '类型',
                dataIndex: 'type',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-cell-sub">' + Ext.String.htmlEncode(typeText[value] || value || '') + '</span>';
                }
            }, {
                text: '对象',
                dataIndex: 'value',
                width: 220,
                renderer: function (value, meta, record) {
                    var text = record.get('type') === 'user' ? userLabel(record.get('userId')) : value;

                    return text ? Ext.String.htmlEncode(text) : '<span class="hui-cell-sub">—</span>';
                }
            }, {
                text: '原因',
                dataIndex: 'reason',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                })
            }, {
                text: '到期',
                dataIndex: 'expiresAt',
                width: 150,
                renderer: function (value) {
                    if (!value) {
                        return '<span class="hui-cell-sub">永久</span>';
                    }
                    var expired = new Date(value).getTime() < Date.now();

                    return Ext.Date.format(new Date(value), 'Y-m-d H:i') +
                        (expired ? ' <span class="hui-tag hui-tag-off">已过期</span>' : '');
                }
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">生效中' : 'hui-tag-off">已停用') + '</span>';
                }
            }, {
                text: '加入时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
                }
            }, {
                text: '操作', width: 108, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' }
        });
        //#endregion

        //#region 候选数据
        // Core 没有"黑名单可选用户"专用端点，一次拉一页用户当候选
        function loadUsers() {
            return Hui.util.Api.request({
                url: 'admin/system/users?pageIndex=1&pageSize=1000',
                method: 'GET'
            }).then(function (result) {
                users = result.items || [];
            });
        }

        function labelOfUser(user) {
            var name = Hui.util.UserNames.nameOf(user);

            if (!name) {
                return user.id;
            }
            //链条退到账号时不再重复拼括号，否则出成 user005（user005）
            return name === user.account ? name : name + '（' + user.account + '）';
        }

        function userLabel(userId) {
            var user = Ext.Array.findBy(users, function (item) {
                return item.id === userId;
            });

            return user ? labelOfUser(user) : userId;
        }
        //#endregion

        //#region 各种方法
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_Type.reset();
            S_Enabled.reset();
            Search();
        }

        // 类型决定第二栏：user 选用户，ip / device 填值
        function buildForm(isEdit) {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 72,
                    msgTarget: 'under'
                },
                items: [{
                    xtype: 'combobox',
                    name: 'type',
                    fieldLabel: '类型',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{ value: 'user', text: '用户' }, { value: 'ip', text: 'IP' }, { value: 'device', text: '设备' }]
                    },
                    value: 'user',
                    allowBlank: false
                }, {
                    xtype: 'combobox',
                    name: 'userId',
                    fieldLabel: '用户',
                    editable: true,
                    minChars: 1,
                    queryMode: 'local',
                    anyMatch: true,
                    forceSelection: true,
                    displayField: 'label',
                    valueField: 'id',
                    store: {
                        fields: ['id', 'label'],
                        data: Ext.Array.map(users, function (user) {
                            return { id: user.id, label: labelOfUser(user) };
                        })
                    }
                }, {
                    name: 'value',
                    fieldLabel: '黑名单值',
                    emptyText: 'IP 或设备标识',
                    hidden: true
                }, {
                    name: 'reason',
                    fieldLabel: '原因'
                }, {
                    xtype: 'datefield',
                    name: 'expiresAt',
                    fieldLabel: '到期时间',
                    format: 'Y-m-d',
                    emptyText: '留空表示永久'
                }, {
                    xtype: 'combobox',
                    name: 'enabled',
                    fieldLabel: '状态',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{ value: 'true', text: '生效中' }, { value: 'false', text: '已停用' }]
                    },
                    value: 'true'
                }]
            };
        }

        function syncTypeFields(form) {
            var isUser = form.down('[name=type]').getValue() === 'user';

            form.down('[name=userId]').setHidden(!isUser);
            form.down('[name=userId]').allowBlank = !isUser;
            form.down('[name=value]').setHidden(isUser);
            form.down('[name=value]').allowBlank = isUser;
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm(isEdit)),
                win;

            form.down('[name=type]').on('select', function () {
                syncTypeFields(form);
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑黑名单' : '新增黑名单',
                width: 460,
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
                    text: '保存',
                    handler: function (button) {
                        Save(win, record, button, form);
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    type: record.get('type'),
                    userId: record.get('userId'),
                    value: record.get('value'),
                    reason: record.get('reason'),
                    enabled: record.get('enabled') === false ? 'false' : 'true'
                });
                form.down('[name=expiresAt]').setValue(
                    record.get('expiresAt') ? new Date(record.get('expiresAt')) : null);
            }
            syncTypeFields(form);
            win.show();
        }

        function Save(win, record, button, form) {
            var basic = form.getForm(),
                values = basic.getValues();

            if (!basic.isValid()) {
                return;
            }
            values.id = record ? record.get('id') : null;
            // getValues() 对 datefield 返回格式化字符串，存 ISO 必须取字段本身的 Date
            var expiresAt = form.down('[name=expiresAt]').getValue();

            values.expiresAt = expiresAt ? expiresAt.toISOString() : null;
            values.enabled = values.enabled !== 'false';
            if (values.type !== 'user') {
                values.userId = null;
            } else {
                values.value = null;
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/system/blacklist/save',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('保存成功');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        function DeleteGrid(record) {
            Ext.Msg.confirm('删除黑名单',
                '确定删除这条' + (typeText[record.get('type')] || '') + '黑名单？删除后对应对象立即恢复访问。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/system/blacklist/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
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
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else {
                DeleteGrid(record);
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
            }),
            addBtn = Ext.create('Ext.button.Button', {
                text: '新增',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openEditor(null);
                }
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Type, S_Enabled, searchBtn, resetBtn]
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
                items: [addBtn]
            }]
        }];

        me.callParent(arguments);

        // 用户候选是弹窗与列表渲染的公共依赖，页面渲染后拉一次
        me.on('afterRender', function () {
            if (!users.length) {
                loadUsers().catch(function (error) {
                    Ext.toast(error.title || '用户列表加载失败 (' + error.status + ')');
                });
            }
        });
    }
});
