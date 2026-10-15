/**
 * 系统配置管理：Core 的 configs 按 groupCode 过滤后整表返回，没有分页端点。
 * 页面范式照本项目 `resources/pages/SysMenu/query.js` 与 `sys/Department.js`：
 * 单张行内编辑 Grid + 顶部一条工具栏，不建 ViewController/ViewModel。
 */
Ext.define('Hui.view.sys.Config', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-config',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: ['Hui.util.Api', 'Hui.util.GridCrud', 'Hui.component.ClearText'],

    cls: 'hui-page',
    layout: 'fit',

    initComponent: function () {
        var me = this,
            requiredMark = ' <span class="hui-required">*</span>',
            allRows = [];

        //#region 搜索控件
        var S_Group = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                emptyText: '全部分组',
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: { fields: ['value', 'text'] }
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '配置 Key / 值 / 说明',
                selectOnFocus: true
            });
        //#endregion

        //#region 主表
        var groupCombo = Ext.create('Ext.form.field.ComboBox', {
            editable: true,
            anyMatch: true,
            forceSelection: false,
            queryMode: 'local',
            displayField: 'value',
            valueField: 'value',
            store: { fields: ['value'] }
        });

        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            groupField: 'groupCode',
            fields: ['id', 'configKey', 'configValue', 'groupCode', 'description', 'isPublic', 'enabled'],
            proxy: {
                type: 'memory',
                enablePaging: true,
                reader: { type: 'json' }
            }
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
                text: '配置 Key' + requiredMark,
                dataIndex: 'configKey',
                width: 200,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '配置 Key 必填', selectOnFocus: true },
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '配置值',
                dataIndex: 'configValue',
                width: 200,
                editor: { xtype: 'textfield', selectOnFocus: true },
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '分组',
                dataIndex: 'groupCode',
                width: 120,
                editor: groupCombo,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">未分组</span>';
                }
            }, {
                text: '说明',
                dataIndex: 'description',
                renderer: Hui.util.GridCrud.qtip,
                width: 240,
                editor: { xtype: 'textfield', selectOnFocus: true }
            }, {
                xtype: 'checkcolumn',
                text: '公开',
                dataIndex: 'isPublic',
                width: 56,
                align: 'center',
                tooltip: '公开项登录前也可读取'
            }, {
                xtype: 'checkcolumn',
                text: '启用',
                dataIndex: 'enabled',
                width: 56,
                align: 'center'
            }, {
                text: '',
                flex: 1,
                menuDisabled: true,
                sortable: false,
                draggable: false,
                resizable: false
            }],
            bbar: { xtype: 'hui-paging' }
        });
        //#endregion

        //#region 各种方法
        function applySearch() {
            var groupCode = S_Group.getValue(),
                keyword = (S_Keyword.getValue() || '').trim().toLowerCase();

            var rows = Ext.Array.filter(allRows, function (row) {
                if (groupCode && row.groupCode !== groupCode) {
                    return false;
                }
                return !keyword || (row.configKey + ' ' + row.configValue + ' ' + row.description).toLowerCase().indexOf(keyword) > -1;
            });

            // 内存 store 的数据必须经 proxy.setData 进入，loadData 后 loadPage 会读到空 proxy
            m_store.getProxy().setData(rows);
            m_store.loadPage(1);
        }

        function applyReset() {
            S_Group.reset();
            S_Keyword.reset();
            applySearch();
        }

        function LoadAll() {
            return Hui.util.Api.request({
                url: 'admin/system/configs',
                method: 'GET'
            }).then(function (list) {
                allRows = list || [];
                fillGroups();
                applySearch();
            }).catch(function (error) {
                Ext.toast(error.title || '配置列表加载失败 (' + error.status + ')');
            });
        }

        // 分组不是 Core 的独立表，是从现有配置里算出来的候选
        function collectGroups() {
            var seen = {}, groups = [];

            Ext.each(allRows, function (row) {
                if (row.groupCode && !seen[row.groupCode]) {
                    seen[row.groupCode] = true;
                    groups.push(row.groupCode);
                }
            });
            return groups.sort();
        }

        function fillGroups() {
            S_Group.getStore().setData(Ext.Array.merge(
                [{ value: '', text: '全部分组' }],
                Ext.Array.map(collectGroups(), function (group) {
                    return { value: group, text: group };
                })));
        }

        function addRow() {
            groupCombo.getStore().setData(Ext.Array.map(collectGroups(), function (group) {
                return { value: group };
            }));

            Hui.util.GridCrud.insertRow(m_grid, {
                configKey: '',
                configValue: '',
                groupCode: S_Group.getValue() || null,
                description: null,
                isPublic: false,
                enabled: true
            });
        }

        function buildPayload(record) {
            return {
                id: Hui.util.GridCrud.idOf(record),
                configKey: (record.get('configKey') || '').trim(),
                configValue: (record.get('configValue') || '').trim() || null,
                groupCode: (record.get('groupCode') || '').trim() || null,
                description: (record.get('description') || '').trim() || null,
                isPublic: record.get('isPublic') === true,
                enabled: record.get('enabled') !== false
            };
        }

        function saveRows(button) {
            Hui.util.GridCrud.saveRows({
                grid: m_grid,
                url: 'admin/system/configs/save',
                label: '配置',
                button: button,
                reload: LoadAll,
                buildPayload: buildPayload,
                validate: function (payload) {
                    return payload.configKey ? null : '新行的配置 Key 必填，已跳过';
                }
            });
        }

        function deleteRows() {
            Hui.util.GridCrud.deleteRows({
                grid: m_grid,
                url: 'admin/system/configs',
                label: '配置',
                title: '删除配置',
                prompt: '先勾选要删除的配置',
                confirmText: '确定删除选中的 {0} 项配置？',
                reload: LoadAll
            });
        }
        //#endregion

        //#region 工具条与主面板
        var searchBtn = Ext.create('Ext.button.Button', {
                text: '搜索',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: applySearch
            }),
            resetBtn = Ext.create('Ext.button.Button', {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: applyReset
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
                handler: LoadAll
            });

        Ext.apply(me, {
            items: [m_grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [S_Group, S_Keyword, ' ', searchBtn, resetBtn, '->', addBtn, saveBtn, deleteBtn, reloadBtn]
            }]
        });

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!allRows.length) {
                LoadAll();
            }
        });
    }
});
