/**
 * 字典管理：照 ESMS_CP `Pages/Sys/Dic/view.js` 的主从搭法——
 * 左边字典类型（单选 + 行内编辑），右边该类型的字典项（勾选 + 行内编辑），选中的一侧变化联动加载另一侧。
 * Core 的 dicts 两个列表端点都不分页，整表返回，所以主表用内存分页、子表直接展示全量。
 */
Ext.define('Hui.view.sys.Dict', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-dict',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: ['Hui.util.Api', 'Hui.util.GridCrud', 'Hui.component.ClearText'],

    cls: 'hui-page',
    layout: 'border',

    initComponent: function () {
        var me = this,
            requiredMark = ' <span class="hui-required">*</span>',
            types = [],
            currentType = null;

        //#region 搜索控件
        var T_Keyword = Ext.create('Hui.component.ClearText', {
            width: 170,
            emptyText: '字典编码 / 名称',
            selectOnFocus: true
        });
        //#endregion

        //#region 主表：字典类型
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'code', 'name', 'description', 'sort', 'enabled'],
            proxy: {
                type: 'memory',
                enablePaging: true,
                reader: { type: 'json' }
            }
        });

        var m_grid = Ext.create('Ext.grid.Panel', {
            title: '字典定义',
            cls: 'hui-erp-grid',
            region: 'center',
            split: true,
            border: false,
            sortableColumns: false,
            store: m_store,
            selModel: {
                selType: 'rowmodel',
                mode: 'SINGLE',
                allowDeselect: true,
                ignoreRightMouseSelection: true
            },
            plugins: [
                { ptype: 'pLayout', layoutKey: 'm_grid' },
                { ptype: 'cellediting', clicksToEdit: 1 }
            ],
            viewConfig: {
                deferEmptyText: false,
                emptyText: '点"新增"加一行，单击单元格直接改，改完点"保存"',
                enableTextSelection: true
            },
            columns: [{
                text: '字典编码' + requiredMark,
                dataIndex: 'code',
                width: 150,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '字典编码必填', selectOnFocus: true }
            }, {
                text: '字典名称' + requiredMark,
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 140,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '字典名称必填', selectOnFocus: true }
            }, {
                xtype: 'numbercolumn',
                text: '排序',
                dataIndex: 'sort',
                width: 60,
                format: '0',
                editor: { xtype: 'numberfield', allowDecimals: false, minValue: 0 }
            }, {
                xtype: 'checkcolumn',
                text: '启用',
                dataIndex: 'enabled',
                width: 56,
                align: 'center'
            }, {
                text: '描述',
                dataIndex: 'description',
                renderer: Hui.util.GridCrud.qtip,
                width: 180,
                editor: { xtype: 'textfield', selectOnFocus: true }
            }, {
                text: '',
                flex: 1,
                menuDisabled: true,
                sortable: false,
                draggable: false,
                resizable: false
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [T_Keyword, ' ', Ext.create('Ext.button.Button', {
                    text: '搜索',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: applyTypeSearch
                }), Ext.create('Ext.button.Button', {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: applyTypeReset
                }), '->', Ext.create('Ext.button.Button', {
                    text: '新增',
                    iconCls: 'x-fa fa-plus',
                    ui: 'default-toolbar',
                    handler: addType
                }), Ext.create('Ext.button.Button', {
                    text: '保存',
                    iconCls: 'x-fa fa-floppy-disk',
                    ui: 'default-toolbar',
                    handler: function (button) {
                        saveTypes(button);
                    }
                }), Ext.create('Ext.button.Button', {
                    text: '删除',
                    iconCls: 'x-fa fa-trash',
                    ui: 'default-toolbar',
                    handler: deleteType
                }), Ext.create('Ext.button.Button', {
                    text: '重载',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: LoadTypes
                })]
            }]
        });
        //#endregion

        //#region 子表：字典项
        var s_store = Ext.create('Ext.data.JsonStore', {
            fields: ['id', 'typeId', 'key', 'value', 'description', 'sort', 'enabled']
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            title: '字典项',
            cls: 'hui-erp-grid',
            region: 'south',
            split: true,
            height: 280,
            minHeight: 140,
            border: false,
            sortableColumns: false,
            store: s_store,
            selModel: {
                selType: 'checkboxmodel',
                mode: 'MULTI',
                ignoreRightMouseSelection: true
            },
            plugins: [
                { ptype: 'pLayout', layoutKey: 's_grid' },
                { ptype: 'cellediting', clicksToEdit: 1 }
            ],
            viewConfig: {
                deferEmptyText: false,
                emptyText: '先在上方选中一个字典',
                enableTextSelection: true
            },
            columns: [{
                text: '键' + requiredMark,
                dataIndex: 'key',
                width: 110,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '键必填', selectOnFocus: true }
            }, {
                text: '值' + requiredMark,
                dataIndex: 'value',
                width: 130,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '值必填', selectOnFocus: true }
            }, {
                xtype: 'numbercolumn',
                text: '排序',
                dataIndex: 'sort',
                width: 60,
                format: '0',
                editor: { xtype: 'numberfield', allowDecimals: false, minValue: 0 }
            }, {
                xtype: 'checkcolumn',
                text: '启用',
                dataIndex: 'enabled',
                width: 56,
                align: 'center'
            }, {
                text: '描述',
                dataIndex: 'description',
                renderer: Hui.util.GridCrud.qtip,
                width: 140,
                editor: { xtype: 'textfield', selectOnFocus: true }
            }, {
                text: '',
                flex: 1,
                menuDisabled: true,
                sortable: false,
                draggable: false,
                resizable: false
            }],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: ['->', Ext.create('Ext.button.Button', {
                    text: '新增项',
                    iconCls: 'x-fa fa-plus',
                    ui: 'default-toolbar',
                    handler: addItem
                }), Ext.create('Ext.button.Button', {
                    text: '保存',
                    iconCls: 'x-fa fa-floppy-disk',
                    ui: 'default-toolbar',
                    handler: function (button) {
                        saveItems(button);
                    }
                }), Ext.create('Ext.button.Button', {
                    text: '删除',
                    iconCls: 'x-fa fa-trash',
                    ui: 'default-toolbar',
                    handler: deleteItems
                })]
            }]
        });
        //#endregion

        //#region 各种方法
        function findType(id) {
            var found = null;

            Ext.each(types, function (row) {
                if (row.id === id) {
                    found = row;
                    return false;
                }
            });
            return found;
        }

        function applyTypeSearch() {
            var keyword = (T_Keyword.getValue() || '').trim().toLowerCase();

            m_store.getProxy().setData(Ext.Array.filter(types, function (row) {
                return !keyword || (row.code + ' ' + row.name).toLowerCase().indexOf(keyword) > -1;
            }));
            m_store.loadPage(1);
        }

        function applyTypeReset() {
            T_Keyword.reset();
            applyTypeSearch();
        }

        function LoadTypes() {
            return Hui.util.Api.request({
                url: 'admin/system/dicts/types',
                method: 'GET'
            }).then(function (list) {
                types = list || [];
                applyTypeSearch();
            }).catch(function (error) {
                Ext.toast(error.title || '字典列表加载失败 (' + error.status + ')');
            });
        }

        function LoadItems(typeId) {
            if (!typeId) {
                s_store.removeAll();
                return Ext.Promise.resolve();
            }
            return Hui.util.Api.request({
                url: 'admin/system/dicts/items?typeId=' + encodeURIComponent(typeId),
                method: 'GET'
            }).then(function (list) {
                s_store.loadData(list || []);
            }).catch(function (error) {
                s_store.removeAll();
                Ext.toast(error.title || '字典项加载失败 (' + error.status + ')');
            });
        }

        function addType() {
            Hui.util.GridCrud.insertRow(m_grid, {
                code: '', name: '', description: null, sort: 0, enabled: true
            });
        }

        function addItem() {
            if (!currentType) {
                Ext.toast('先在上方选中一个字典');
                return;
            }
            Hui.util.GridCrud.insertRow(s_grid, {
                typeId: currentType.id, key: '', value: '', description: null, sort: 0, enabled: true
            });
        }

        function buildTypePayload(record) {
            return {
                id: Hui.util.GridCrud.idOf(record),
                code: (record.get('code') || '').trim(),
                name: (record.get('name') || '').trim(),
                description: (record.get('description') || '').trim() || null,
                sort: record.get('sort') || 0,
                enabled: record.get('enabled') !== false
            };
        }

        function buildItemPayload(record) {
            return {
                id: Hui.util.GridCrud.idOf(record),
                typeId: currentType ? currentType.id : record.get('typeId'),
                key: (record.get('key') || '').trim(),
                value: (record.get('value') || '').trim(),
                description: (record.get('description') || '').trim() || null,
                sort: record.get('sort') || 0,
                enabled: record.get('enabled') !== false
            };
        }

        function saveTypes(button) {
            Hui.util.GridCrud.saveRows({
                grid: m_grid,
                url: 'admin/system/dicts/type/save',
                label: '字典',
                button: button,
                reload: LoadTypes,
                buildPayload: buildTypePayload,
                validate: function (payload) {
                    return payload.code && payload.name
                        ? null
                        : '「' + (payload.name || payload.code || '新行') + '」编码和名称必填，已跳过';
                }
            });
        }

        function saveItems(button) {
            Hui.util.GridCrud.saveRows({
                grid: s_grid,
                url: 'admin/system/dicts/item/save',
                label: '字典项',
                button: button,
                reload: function () {
                    return LoadItems(currentType && currentType.id);
                },
                buildPayload: buildItemPayload,
                validate: function (payload) {
                    return payload.key && payload.value
                        ? null
                        : '「' + (payload.key || '新行') + '」键与值必填，已跳过';
                }
            });
        }

        function deleteType() {
            Hui.util.GridCrud.deleteRows({
                grid: m_grid,
                url: 'admin/system/dicts/type',
                label: '字典',
                title: '删除字典',
                prompt: '先选中要删除的字典',
                confirmText: function (records) {
                    return '确定删除字典「' + records[0].get('name') + '」？其下仍有字典项时无法删除。';
                },
                reload: function () {
                    s_store.removeAll();
                    currentType = null;
                    return LoadTypes();
                }
            });
        }

        function deleteItems() {
            Hui.util.GridCrud.deleteRows({
                grid: s_grid,
                url: 'admin/system/dicts/item',
                label: '字典项',
                title: '删除字典项',
                prompt: '先勾选要删除的字典项',
                confirmText: '确定删除选中的 {0} 个字典项？',
                reload: function () {
                    return LoadItems(currentType && currentType.id);
                }
            });
        }

        // 主子表关联：选中字典才拉明细，未保存的新行不参与联动
        m_grid.on('selectionchange', function (selModel, selected) {
            var id = selected.length ? Hui.util.GridCrud.idOf(selected[0]) : null;

            currentType = id ? findType(id) : null;
            LoadItems(id);
        });
        //#endregion

        Ext.apply(me, {
            items: [m_grid, s_grid]
        });

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!types.length) {
                LoadTypes();
            }
        });
    }
});
