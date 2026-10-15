/**
 * 多语言资源：Core 的 admin/system/i18n 是服务端分页（systemCode/language/keyword），保存一次一条。
 * 页面范式照 `sys/Config.js`：单张行内编辑 Grid + 顶部一条工具栏，按 systemCode 分组。
 */
Ext.define('Hui.view.sys.I18n', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-i18n',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: ['Hui.util.Api', 'Hui.util.GridCrud', 'Hui.component.ClearText', 'Hui.component.PagingBar'],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            requiredMark = ' <span class="hui-required">*</span>';

        //#region 搜索控件
        var S_System = Ext.create('Ext.form.field.ComboBox', {
                width: 130,
                editable: false,
                queryMode: 'local',
                displayField: 'value',
                valueField: 'value',
                store: {
                    fields: ['value'],
                    data: [{ value: '' }, { value: 'extjs' }, { value: 'adminweb' }, { value: 'h5' }, { value: 'uniapp' }]
                },
                value: ''
            }),
            S_Language = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'value',
                valueField: 'value',
                store: {
                    fields: ['value'],
                    data: [{ value: '' }, { value: 'zh-CN' }, { value: 'en' }, { value: 'ja-JP' }]
                },
                value: ''
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '资源 Key / 文本',
                selectOnFocus: true
            });

        function GetSearch() {
            return {
                systemCode: S_System.getValue() || '',
                language: S_Language.getValue() || '',
                keyword: (S_Keyword.getValue() || '').trim()
            };
        }
        //#endregion

        //#region 主表
        // 服务端分页只认 pageIndex/pageSize，不支持客户端排序，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            groupField: 'systemCode',
            fields: ['id', 'systemCode', 'resourceKey', 'language', 'value', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/i18n'),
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
                }
            }
        });

        var systemCombo = Ext.create('Ext.form.field.ComboBox', {
                editable: true,
                queryMode: 'local',
                displayField: 'value',
                valueField: 'value',
                store: { fields: ['value'], data: [{ value: 'extjs' }, { value: 'adminweb' }, { value: 'h5' }, { value: 'uniapp' }] }
            }),
            languageCombo = Ext.create('Ext.form.field.ComboBox', {
                editable: true,
                queryMode: 'local',
                displayField: 'value',
                valueField: 'value',
                store: { fields: ['value'], data: [{ value: 'zh-CN' }, { value: 'en' }, { value: 'ja-JP' }] }
            });

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            store: m_store,
            selModel: {
                selType: 'checkboxmodel',
                mode: 'MULTI',
                ignoreRightMouseSelection: true
            },
            plugins: [
                { ptype: 'pLayout', layoutKey: 'm_grid' },
                { ptype: 'cellediting', clicksToEdit: 1 }
            ],
            features: [{
                ftype: 'grouping',
                groupHeaderTpl: '{name} · {rows.length} 项'
            }],
            viewConfig: {
                deferEmptyText: false,
                emptyText: '点"新增"加一行，单击单元格直接改，改完点"保存"',
                enableTextSelection: true
            },
            columns: [{
                text: '系统' + requiredMark,
                dataIndex: 'systemCode',
                width: 120,
                editor: systemCombo
            }, {
                text: '语言' + requiredMark,
                dataIndex: 'language',
                width: 100,
                editor: languageCombo
            }, {
                text: '资源 Key' + requiredMark,
                dataIndex: 'resourceKey',
                width: 220,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '资源 Key 必填', selectOnFocus: true }
            }, {
                text: '文本' + requiredMark,
                dataIndex: 'value',
                flex: 1,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '文本必填', selectOnFocus: true }
            }, {
                text: '更新时间',
                dataIndex: 'updatedAt',
                width: 150,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
                }
            }],
            bbar: { xtype: 'hui-paging' }
        });
        //#endregion

        //#region 各种方法
        function Reset() {
            S_System.reset();
            S_Language.reset();
            S_Keyword.reset();
            Search();
        }

        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function addRow() {
            Hui.util.GridCrud.insertRow(m_grid, {
                systemCode: S_System.getValue() || 'extjs',
                resourceKey: '',
                language: S_Language.getValue() || 'zh-CN',
                value: '',
                updatedAt: null
            });
        }

        function buildPayload(record) {
            return {
                id: Hui.util.GridCrud.idOf(record),
                systemCode: (record.get('systemCode') || '').trim(),
                resourceKey: (record.get('resourceKey') || '').trim(),
                language: (record.get('language') || '').trim(),
                value: (record.get('value') || '').trim()
            };
        }

        function saveRows(button) {
            Hui.util.GridCrud.saveRows({
                grid: m_grid,
                url: 'admin/system/i18n/save',
                label: '资源',
                button: button,
                reload: ReloadGrid,
                buildPayload: buildPayload,
                validate: function (payload) {
                    if (!payload.systemCode || !payload.language) {
                        return '「' + (payload.resourceKey || '新行') + '」缺系统或语言，已跳过';
                    }
                    if (!payload.resourceKey || !payload.value) {
                        return '「' + (payload.resourceKey || '新行') + '」资源 Key 与文本必填，已跳过';
                    }
                    return null;
                }
            });
        }

        function deleteRows() {
            Hui.util.GridCrud.deleteRows({
                grid: m_grid,
                url: 'admin/system/i18n',
                label: '资源',
                title: '删除资源',
                prompt: '先勾选要删除的资源',
                confirmText: '确定删除选中的 {0} 项资源？',
                reload: ReloadGrid
            });
        }
        //#endregion

        //#region 工具条与主面板
        var searchBtn = Ext.create('Ext.button.Button', {
                text: '搜索',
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
                handler: addRow
            }),
            saveBtn = Ext.create('Ext.button.Button', {
                text: '保存',
                iconCls: 'x-fa fa-floppy-disk',
                ui: 'default-toolbar',
                handler: function (button) {
                    saveRows(button);
                }
            }),
            deleteBtn = Ext.create('Ext.button.Button', {
                text: '删除',
                iconCls: 'x-fa fa-trash',
                ui: 'default-toolbar',
                handler: deleteRows
            }),
            reloadBtn = Ext.create('Ext.button.Button', {
                text: '重载',
                iconCls: 'x-fa fa-sync',
                ui: 'default-toolbar',
                handler: ReloadGrid
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_System, S_Language, S_Keyword, ' ', searchBtn, resetBtn, '->', addBtn, saveBtn, deleteBtn, reloadBtn]
        }, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!m_store.getCount()) {
                Search();
            }
        });
    }
});
