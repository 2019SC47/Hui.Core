Ext.define('Hui.view.erp.master.Material', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-master-material',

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

    // 物料维护：字段与 Core 的 ErpMaterialDto / SaveErpMaterialInput 对齐。
    // Core 的物料没有删除端点（只有 enable/disable），所以操作列不给"删除"
    initComponent: function () {
        var me = this,
            categoryMap = {},
            uomMap = {},
            categoryCandidates = [],
            uomCandidates = [];

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 190,
                emptyText: '编码 / 名称',
                selectOnFocus: true
            }),
            S_Category = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部分类'}]},
                value: ''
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
                categoryId: S_Category.getValue() || '',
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
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'code', 'name', 'specification', 'model', 'categoryId',
                'baseUomId', 'stockManaged', 'safetyStock', 'enabled'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/materials'),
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
                width: 130
            }, {
                text: '名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 160
            }, {
                text: '规格',
                dataIndex: 'specification',
                width: 120,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                })
            }, {
                text: '型号',
                dataIndex: 'model',
                width: 110,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                })
            }, {
                text: '分类',
                dataIndex: 'categoryId',
                width: 120,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(categoryMap[value] || value) : '—';
                }
            }, {
                text: '基础单位',
                dataIndex: 'baseUomId',
                width: 100,
                renderer: function (value) {
                    return Ext.String.htmlEncode(uomMap[value] || value || '—');
                }
            }, {
                text: '库存管理',
                dataIndex: 'stockManaged',
                width: 90,
                renderer: function (value) {
                    return value ? '是' : '否';
                }
            }, {
                text: '安全库存',
                dataIndex: 'safetyStock',
                width: 100,
                renderer: function (value) {
                    return Ext.Number.toFixed(Number(value) || 0, 2);
                }
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '操作', width: 108, menuDisabled: true,
                renderer: function (value, meta, record) {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="toggle">' + (record.get('enabled') ? '停用' : '启用') + '</a>';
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
            S_Category.setValue('');
            S_Enabled.reset();
            Search();
        }

        // 分类清单是扁平的（Core 的路由叫 tree 但返回带 parentId 的列表），下拉按启用项平铺展示
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/erp/material-categories/tree?enabled=true'}),
                Hui.util.Api.request({url: 'admin/erp/uoms?enabled=true'})
            ]).then(function (results) {
                var categories = results[0] || [],
                    uoms = results[1] || [];

                categoryMap = {};
                categoryCandidates = [{value: '', text: '（不选）'}];
                Ext.each(categories, function (item) {
                    categoryMap[item.id] = item.name;
                    categoryCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                });

                uomMap = {};
                uomCandidates = [];
                Ext.each(uoms, function (item) {
                    uomMap[item.id] = item.code;
                    uomCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                });

                S_Category.getStore().setData(categoryCandidates);
                m_grid.getView().refresh();
            }, function () {
                // 下拉源拉不到只影响分类/单位回显与新增选择，已有物料照常浏览
            });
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
                    blankText: '请输入物料编码',
                    maxLength: 50
                }, {
                    name: 'name',
                    fieldLabel: '名称',
                    allowBlank: false,
                    blankText: '请输入物料名称',
                    maxLength: 200
                }, {
                    name: 'specification',
                    fieldLabel: '规格',
                    maxLength: 300
                }, {
                    name: 'model',
                    fieldLabel: '型号',
                    maxLength: 200
                }, {
                    xtype: 'combobox',
                    name: 'categoryId',
                    fieldLabel: '分类',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: categoryCandidates}
                }, {
                    xtype: 'combobox',
                    name: 'baseUomId',
                    fieldLabel: '基础单位',
                    allowBlank: false,
                    blankText: '请选择基础单位',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: uomCandidates}
                }, {
                    xtype: 'checkboxfield',
                    name: 'stockManaged',
                    fieldLabel: '库存管理',
                    inputValue: true,
                    uncheckedValue: false
                }, {
                    xtype: 'numberfield',
                    name: 'safetyStock',
                    fieldLabel: '安全库存',
                    minValue: 0,
                    decimalPrecision: 4,
                    value: 0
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
                title: isEdit ? '编辑物料 · ' + record.get('code') : '新增物料',
                width: 500,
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
                    specification: record.get('specification'),
                    model: record.get('model'),
                    categoryId: record.get('categoryId'),
                    baseUomId: record.get('baseUomId'),
                    stockManaged: record.get('stockManaged'),
                    safetyStock: record.get('safetyStock'),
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
                url: 'admin/erp/materials/save',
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

        function ToggleEnabled(record) {
            Hui.util.Api.request({
                url: 'admin/erp/materials/' + record.get('id') + (record.get('enabled') ? '/disable' : '/enable'),
                method: 'POST'
            }).then(function () {
                Ext.toast(record.get('enabled') ? '已停用' : '已启用');
                ReloadGrid();
            }).catch(function (error) {
                Ext.toast(error.title || '操作失败 (' + error.status + ')');
            });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else {
                ToggleEnabled(record);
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
                text: '新增物料',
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
            items: [S_Keyword, S_Category, S_Enabled, searchBtn, resetBtn]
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

        // 分类与单位是全局/组织内的少量数据，页面打开取一次就够，启停不会改动它们
        me.on('afterrender', loadSources, me, { single: true });
    }
});
