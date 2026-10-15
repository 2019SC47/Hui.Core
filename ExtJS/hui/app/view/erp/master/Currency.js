Ext.define('Hui.view.erp.master.Currency', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-master-currency',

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

    // 币种维护：字段与 Core 的 ErpCurrencyDto / SaveErpCurrencyInput 对齐。
    // Core 既没有币种删除端点也没有启停端点，所以操作列只有"编辑"，停用只能改表单的 enabled；
    // 编码入库前 ToUpperInvariant，"三个英文字母"是服务端业务校验，页面不重复实现
    initComponent: function () {
        var me = this;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '币种编码 / 名称',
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
                        Search();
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
            pageSize: 100,
            fields: ['id', 'code', 'name', 'decimalDigits', 'enabled'],
            proxy: {
                type: 'memory',
                enablePaging: true,
                reader: {type: 'json'}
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
                text: '币种编码',
                dataIndex: 'code',
                width: 140
            }, {
                text: '币种名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 220
            }, {
                text: '小数位数',
                dataIndex: 'decimalDigits',
                width: 100
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '操作', width: 80, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 各种方法
        function Search() {
            var cond = GetSearch();

            Hui.util.Api.request({
                url: 'admin/erp/currencies' + (cond.enabled ? '?enabled=' + cond.enabled : '')
            }).then(function (list) {
                hideLoadError();
                m_store.getProxy().setData(Ext.Array.filter(list || [], function (row) {
                    return !cond.keyword || (row.code + row.name).indexOf(cond.keyword) >= 0;
                }));
                m_store.loadPage(1);
            }, function (error) {
                showLoadError(error);
                m_store.getProxy().setData([]);
                m_store.loadPage(1);
            });
        }

        function ReloadGrid() {
            Search();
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
                    fieldLabel: '币种编码',
                    allowBlank: false,
                    maxLength: 3
                }, {
                    name: 'name',
                    fieldLabel: '币种名称',
                    allowBlank: false,
                    maxLength: 100
                }, {
                    name: 'decimalDigits',
                    fieldLabel: '小数位数',
                    xtype: 'numberfield',
                    minValue: 0,
                    maxValue: 4,
                    decimalPrecision: 0,
                    value: 2
                }, {
                    name: 'enabled',
                    fieldLabel: '状态',
                    xtype: 'checkbox',
                    boxLabel: '启用',
                    inputValue: true,
                    uncheckedValue: false
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑币种 · ' + record.get('code') : '新增币种',
                width: 440,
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

            // Core 的 save 支持插入（Id 为空即新增），只是没有删除端点，所以这里保留"新增"、去掉"删除"
            if (isEdit) {
                form.getForm().setValues({
                    code: record.get('code'),
                    name: record.get('name'),
                    decimalDigits: record.get('decimalDigits'),
                    enabled: record.get('enabled')
                });
            } else {
                form.getForm().setValues({decimalDigits: 2, enabled: true});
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
                url: 'admin/erp/currencies/save',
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

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'edit') {
                openEditor(record);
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
                text: '新增币种',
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
                items: [addBtn]
            }]
        }];

        me.callParent(arguments);
    }
});
