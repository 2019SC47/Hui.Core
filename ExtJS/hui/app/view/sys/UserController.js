Ext.define('Hui.view.sys.UserController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.sysUser',

    requires: ['Hui.util.Api'],

    getStore: function () {
        return this.lookupReference('userGrid').getStore();
    },

    onSearch: function () {
        var values = this.lookupReference('queryForm').getValues();

        this.getStore().setExtraParams({
            keyword: values.keyword || '',
            state: values.state === undefined ? '' : values.state
        });
        this.getStore().loadPage(1);
    },

    onReset: function () {
        this.lookupReference('queryForm').reset();
        this.onSearch();
    },

    // 服务端分页参数固定 pageIndex/pageSize 且不支持客户端排序，翻页只按当前条件重新取页
    onReload: function () {
        var store = this.getStore();

        store.loadPage(store.currentPage);
    },

    onLoadSuccess: function () {
        this.hideLoadError();
    },

    onLoadException: function (proxy, response) {
        var error = Hui.util.Api.buildError({
            status: response.status,
            responseText: response.responseText,
            headers: response.getAllResponseHeaders ? this.parseHeaders(response) : {}
        });

        this.showLoadError(error);
    },

    parseHeaders: function (response) {
        var headers = {};

        if (response.getResponseHeader) {
            headers['x-trace-id'] = response.getResponseHeader('x-trace-id');
        }
        return headers;
    },

    showLoadError: function (error) {
        var message = error.title || '请求失败 (' + error.status + ')';

        this.getViewModel().set('loadErrorHtml',
            '<i class="x-fa fa-triangle-exclamation"></i>' + Ext.String.htmlEncode(message) +
            (error.traceId ? ' · traceId ' + Ext.String.htmlEncode(error.traceId) : '') +
            '<a class="hui-link" href="#" data-action="retry">重试</a>');
        this.lookupReference('loadError').show();
    },

    hideLoadError: function () {
        this.lookupReference('loadError').hide();
    },

    onRetryClick: function (event, target) {
        if (target && target.getAttribute('data-action') === 'retry') {
            event.preventDefault();
            this.onReload();
        }
    },

    onAdd: function () {
        this.openEditor(null);
    },

    onEdit: function (grid, rowIndex, colIndex, item, event, record) {
        this.openEditor(record);
    },

    onDelete: function (grid, rowIndex, colIndex, item, event, record) {
        var me = this;

        Ext.Msg.confirm('删除用户',
            '确定删除账号「' + record.get('account') + '」？该操作不可恢复。',
            function (choice) {
                if (choice !== 'yes') {
                    return;
                }
                Hui.util.Api.request({
                    url: 'admin/system/users/' + record.get('id'),
                    method: 'DELETE'
                }).then(function () {
                    Ext.toast('已删除');
                    me.onReload();
                }).catch(function (error) {
                    Ext.toast(error.title || '删除失败 (' + error.status + ')');
                });
            });
    },

    openEditor: function (record) {
        var me = this,
            isEdit = !!record,
            win;

        win = Ext.create('Ext.window.Window', {
            title: isEdit ? '编辑用户 · ' + record.get('account') : '新增用户',
            width: 520,
            modal: true,
            resizable: false,
            layout: {
                type: 'vbox',
                align: 'stretch'
            },
            items: [{
                xtype: 'form',
                reference: 'editorForm',
                bodyPadding: 20,
                border: false,
                defaults: {
                    xtype: 'textfield',
                    labelWidth: 76,
                    labelAlign: 'right',
                    anchor: '100%',
                    margin: '0 0 14',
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
                    rows: 3
                }]
            }],
            buttons: [{
                text: '取消',
                handler: function () {
                    win.close();
                }
            }, {
                text: '保存',
                cls: 'hui-btn-primary',
                handler: function (button) {
                    me.onSave(win, record, button);
                }
            }]
        });

        if (isEdit) {
            win.down('form').loadRecord(record);
        }
        win.show();
    },

    onSave: function (win, record, button) {
        var me = this,
            form = win.down('form').getForm(),
            values;

        if (!form.isValid()) {
            return;
        }
        values = form.getValues();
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
            me.onReload();
        }).catch(function (error) {
            button.setDisabled(false).setText('保存');
            Ext.toast(error.title || '保存失败 (' + error.status + ')');
        });
    }
});
