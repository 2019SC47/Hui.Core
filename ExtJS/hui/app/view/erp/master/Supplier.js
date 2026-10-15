Ext.define('Hui.view.erp.master.Supplier', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-master-supplier',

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

    // 供应商维护：写法与 sys/User 一致（查询卡 + 表格卡、闭包 handler、弹窗编辑），
    // 字段与 Core 的 ErpSupplierDto / SaveErpSupplierInput 逐条对齐
    initComponent: function () {
        var me = this;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '编码 / 名称',
                selectOnFocus: true
            }),
            S_Enabled = Ext.create('Ext.form.field.ComboBox', {
                width: 100,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'true', text: '启用'}, {value: 'false', text: '停用'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                enabled: S_Enabled.getValue() === undefined ? '' : S_Enabled.getValue()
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
        // Core 只按 OrgId + keyword + enabled 过滤，服务端分页不支持列排序
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'code', 'name', 'shortName', 'contactName', 'phone', 'email',
                'address', 'taxNo', 'paymentTerms', 'enabled'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/suppliers'),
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
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '编码',
                dataIndex: 'code',
                width: 120
            }, {
                text: '名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 180
            }, {
                text: '联系人',
                dataIndex: 'contactName',
                width: 100,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '电话',
                dataIndex: 'phone',
                renderer: Hui.util.GridCrud.qtip,
                width: 120
            }, {
                text: '邮箱',
                dataIndex: 'email',
                renderer: Hui.util.GridCrud.qtip,
                width: 170
            }, {
                text: '简称',
                dataIndex: 'shortName',
                width: 100,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                })
            }, {
                text: '税号',
                dataIndex: 'taxNo',
                width: 150,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '账期',
                dataIndex: 'paymentTerms',
                width: 110,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '地址',
                dataIndex: 'address',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '操作', width: 140, menuDisabled: true,
                renderer: function (value, meta, record) {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="toggle">' + (record.get('enabled') ? '停用' : '启用') + '</a>' +
                        '<span class="hui-col-sep">|</span><a class="hui-link" data-act="delete">删除</a>';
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
        }

        function Reset() {
            S_Keyword.reset();
            S_Enabled.reset();
            Search();
        }

        function buildForm() {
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
                    name: 'code',
                    fieldLabel: '编码',
                    allowBlank: false,
                    blankText: '请输入供应商编码',
                    maxLength: 50
                }, {
                    name: 'name',
                    fieldLabel: '名称',
                    allowBlank: false,
                    blankText: '请输入供应商名称',
                    maxLength: 200
                }, {
                    name: 'shortName',
                    fieldLabel: '简称',
                    maxLength: 100
                }, {
                    name: 'contactName',
                    fieldLabel: '联系人',
                    maxLength: 100
                }, {
                    name: 'phone',
                    fieldLabel: '电话',
                    maxLength: 50
                }, {
                    name: 'email',
                    fieldLabel: '邮箱',
                    vtype: 'email',
                    maxLength: 200
                }, {
                    name: 'taxNo',
                    fieldLabel: '税号',
                    maxLength: 100
                }, {
                    name: 'paymentTerms',
                    fieldLabel: '账期',
                    maxLength: 500
                }, {
                    name: 'address',
                    fieldLabel: '地址',
                    maxLength: 500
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
                        data: [{value: true, text: '启用'}, {value: false, text: '停用'}]
                    },
                    value: true
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑供应商 · ' + record.get('name') : '新增供应商',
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
                    text: '保存',
                    handler: function (button) {
                        Save(win, record, button, form);
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    code: record.get('code'),
                    name: record.get('name'),
                    shortName: record.get('shortName'),
                    contactName: record.get('contactName'),
                    phone: record.get('phone'),
                    email: record.get('email'),
                    taxNo: record.get('taxNo'),
                    paymentTerms: record.get('paymentTerms'),
                    address: record.get('address'),
                    enabled: record.get('enabled')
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
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/erp/suppliers/save',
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

        // Core 的启停是两个独立端点，不在 save 里改，避免和并发编辑互相覆盖
        function ToggleEnabled(record) {
            Hui.util.Api.request({
                url: 'admin/erp/suppliers/' + record.get('id') + (record.get('enabled') ? '/disable' : '/enable'),
                method: 'POST'
            }).then(function () {
                Ext.toast(record.get('enabled') ? '已停用' : '已启用');
                ReloadGrid();
            }).catch(function (error) {
                Ext.toast(error.title || '操作失败 (' + error.status + ')');
            });
        }

        function DeleteGrid(record) {
            Ext.Msg.confirm('删除供应商',
                '确定删除「' + Ext.String.htmlEncode(record.get('name')) + '」？该操作不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/erp/suppliers/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else if (target.getAttribute('data-act') === 'toggle') {
                ToggleEnabled(record);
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
                text: '新增供应商',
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
            items: [S_Keyword, S_Enabled, searchBtn, resetBtn]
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
    }
});
