Ext.define('Hui.view.sys.User', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-user',

    requires: [
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.grid.column.Action',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 样板页：查询卡 + 表格卡，写法对齐 ERP_A MW 系列 query.js（单文件、闭包 handler、普通函数做 CRUD）
    initComponent: function () {
        var me = this;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '账号 / 登录名 / 姓名',
                selectOnFocus: true
            }),
            S_State = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 1, text: '启用'}, {value: 0, text: '停用'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                state: S_State.getValue() === undefined ? '' : S_State.getValue()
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
            pageSize: 20,
            fields: ['id', 'account', 'loginName', 'name', 'state', 'lastLoginAt', 'remark'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/users'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {
                    type: 'json',
                    rootProperty: 'items',
                    totalProperty: 'totalCount'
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
            border: false,
            sortableColumns: false,
            store: m_store,
            viewConfig: {
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '账号',
                dataIndex: 'account',
                width: 150
            }, {
                text: '姓名',
                dataIndex: 'name',
                width: 130
            }, {
                text: '登录名',
                dataIndex: 'loginName',
                width: 130
            }, {
                text: '状态',
                dataIndex: 'state',
                width: 100,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 1 ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '最后登录',
                dataIndex: 'lastLoginAt',
                width: 160,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
                }
            }, {
                text: '备注',
                dataIndex: 'remark',
                flex: 1,
                tooltip: 'remark'
            }, {
                xtype: 'actioncolumn',
                text: '操作',
                width: 108,
                items: [{
                    text: '编辑',
                    handler: function (grid, rowIndex) {
                        openEditor(grid.getStore().getAt(rowIndex));
                    }
                }, {
                    text: '删除',
                    handler: function (grid, rowIndex) {
                        DeleteGrid(grid.getStore().getAt(rowIndex));
                    }
                }]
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
        }

        function Reset() {
            S_Keyword.reset();
            S_State.reset();
            Search();
        }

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
                    name: 'account',
                    fieldLabel: '账号',
                    allowBlank: false,
                    blankText: '请输入账号',
                    readOnly: isEdit
                }, {
                    name: 'loginName',
                    fieldLabel: '登录名',
                    emptyText: '留空则与账号相同'
                }, {
                    name: 'name',
                    fieldLabel: '姓名',
                    allowBlank: false,
                    blankText: '请输入姓名'
                }, {
                    name: 'password',
                    fieldLabel: '密码',
                    inputType: 'password',
                    allowBlank: isEdit,
                    blankText: '新增用户必须设置密码',
                    emptyText: isEdit ? '留空表示不修改' : '至少 6 位'
                }, {
                    xtype: 'combobox',
                    name: 'state',
                    fieldLabel: '状态',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: 1, text: '启用'}, {value: 0, text: '停用'}]
                    },
                    value: 1
                }, {
                    xtype: 'textareafield',
                    name: 'remark',
                    fieldLabel: '备注',
                    height: 66
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = buildForm(isEdit),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑用户 · ' + record.get('account') : '新增用户',
                width: 480,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    cls: 'hui-btn-ghost',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存',
                    cls: 'hui-btn-primary',
                    handler: function (button) {
                        Save(win, record, button, form);
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    account: record.get('account'),
                    loginName: record.get('loginName'),
                    name: record.get('name'),
                    state: record.get('state'),
                    remark: record.get('remark')
                });
            }
            win.show();
        }

        function Save(win, record, button, form) {
            var basic = form.getForm(),
                values;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            values.id = record ? record.get('id') : null;
            if (record && !values.password) {
                delete values.password;
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/system/users/save',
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
            Ext.Msg.confirm('删除用户',
                '确定删除账号「' + Ext.String.htmlEncode(record.get('account')) + '」？该操作不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/system/users/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }
        //#endregion

        //#region 工具条与主面板
        var searchBtn = Ext.create('Ext.button.Button', {
                text: '查询',
                iconCls: 'x-fa fa-search',
                cls: 'hui-btn-primary',
                handler: Search
            }),
            resetBtn = Ext.create('Ext.button.Button', {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                cls: 'hui-btn-ghost',
                handler: Reset
            }),
            addBtn = Ext.create('Ext.button.Button', {
                text: '新增用户',
                iconCls: 'x-fa fa-plus',
                cls: 'hui-btn-ghost',
                handler: function () {
                    openEditor(null);
                }
            });

        me.items = [{
            xtype: 'container',
            cls: 'hui-card hui-query-bar',
            margin: '0 0 12',
            padding: '12 16',
            layout: {
                type: 'vbox',
                align: 'stretch'
            },
            items: [{
                xtype: 'component',
                cls: 'hui-page-desc',
                margin: '0 0 10',
                html: '平台账号台账；停用后的账号无法登录，删除不可恢复。'
            }, {
                xtype: 'container',
                layout: {
                    type: 'hbox',
                    align: 'middle'
                },
                defaults: {
                    margin: '0 8px 0 0'
                },
                items: [S_Keyword, S_State, {xtype: 'component', flex: 1}, searchBtn, resetBtn]
            }]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-card hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                padding: '10 12 0',
                items: [addBtn]
            }]
        }];

        me.callParent(arguments);
    }
});
