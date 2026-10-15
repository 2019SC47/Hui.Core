/**
 * 博客标签维护：Core 的 `GET admin/blog/tags` 是整表裸数组（无分页、无使用计数），
 * 写端点只有单条 `POST tags/save` 与 `DELETE tags/{id}`，所以沿用 sys/Config 的行内编辑 + 串行提交形态。
 */
Ext.define('Hui.view.content.BlogTag', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.content-blog-tag',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: ['Hui.util.Api', 'Hui.util.GridCrud', 'Hui.component.ClearText', 'Hui.component.PagingBar'],

    cls: 'hui-page',
    layout: 'fit',

    initComponent: function () {
        var me = this,
            requiredMark = ' <span class="hui-required">*</span>',
            allRows = [];

        //#region 搜索控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
            width: 210,
            emptyText: '标签名称',
            selectOnFocus: true
        });
        //#endregion

        //#region 主表
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'name', 'sort', 'enabled'],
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
            viewConfig: {
                deferEmptyText: false,
                emptyText: '点"新增"加一行，单击单元格直接改，改完点"保存"',
                enableTextSelection: true
            },
            columns: [{
                text: '标签名称' + requiredMark,
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 200,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '标签名称必填', selectOnFocus: true }
            }, {
                xtype: 'numbercolumn',
                text: '排序',
                dataIndex: 'sort',
                width: 90,
                align: 'right',
                format: '0',
                editor: { xtype: 'numberfield', allowBlank: false, minValue: 0, decimalPrecision: 0 }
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
            var keyword = (S_Keyword.getValue() || '').trim().toLowerCase(),
                rows = Ext.Array.filter(allRows, function (row) {
                    return !keyword || String(row.name).toLowerCase().indexOf(keyword) > -1;
                });

            // 内存 store 的数据必须经 proxy.setData 进入，loadData 后 loadPage 会读到空 proxy
            m_store.getProxy().setData(rows);
            m_store.loadPage(1);
        }

        function applyReset() {
            S_Keyword.reset();
            applySearch();
        }

        function LoadAll() {
            return Hui.util.Api.request({
                url: 'admin/blog/tags',
                method: 'GET'
            }).then(function (list) {
                allRows = list || [];
                applySearch();
            }).catch(function (error) {
                Ext.toast(error.title || '标签列表加载失败 (' + error.status + ')');
            });
        }

        function addRow() {
            Hui.util.GridCrud.insertRow(m_grid, {
                name: '',
                sort: (allRows.length + 1) * 10,
                enabled: true
            });
        }

        function buildPayload(record) {
            return {
                id: Hui.util.GridCrud.idOf(record),
                name: (record.get('name') || '').trim(),
                sort: Number(record.get('sort') || 0),
                enabled: record.get('enabled') !== false
            };
        }

        function saveRows(button) {
            Hui.util.GridCrud.saveRows({
                grid: m_grid,
                url: 'admin/blog/tags/save',
                label: '标签',
                button: button,
                reload: LoadAll,
                buildPayload: buildPayload,
                validate: function (payload) {
                    return payload.name ? null : '新行的标签名称必填，已跳过';
                }
            });
        }

        function deleteRows() {
            Hui.util.GridCrud.deleteRows({
                grid: m_grid,
                url: 'admin/blog/tags',
                label: '标签',
                title: '删除标签',
                prompt: '先勾选要删除的标签',
                // Core 只按 BlogPostTag 关联拦下在用标签，页面上没有使用计数，提示里说清为什么可能失败
                confirmText: '确定删除选中的 {0} 个标签？已被博客引用的标签会被后端拒绝。',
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
                items: [S_Keyword, ' ', searchBtn, resetBtn, '->', addBtn, saveBtn, deleteBtn, reloadBtn]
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
