/**
 * 视频分类维护：Core `GET admin/video/categories` 是整表裸数组（Sort→Name 排序），
 * 写端点只有单条 `POST categories/save` 与 `DELETE categories/{id}`，所以沿用行内编辑 + 串行提交形态。
 * 名称的必填与 80 字上限在 Core 是 UserFriendlyException（403），页面只做同规则的前置拦截，不自己改文案。
 */
Ext.define('Hui.view.video.Category', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.video-category',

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
            emptyText: '分类名称',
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
                text: '分类名称' + requiredMark,
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 220,
                editor: {
                    xtype: 'textfield',
                    allowBlank: false,
                    blankText: '分类名称必填',
                    maxLength: 80,
                    selectOnFocus: true
                }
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
                url: 'admin/video/categories',
                method: 'GET'
            }).then(function (list) {
                allRows = list || [];
                applySearch();
            }).catch(function (error) {
                Ext.toast(error.title || '视频分类加载失败 (' + error.status + ')');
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
                url: 'admin/video/categories/save',
                label: '视频分类',
                button: button,
                reload: LoadAll,
                buildPayload: buildPayload,
                validate: function (payload) {
                    if (!payload.name) {
                        return '新行的分类名称必填，已跳过';
                    }
                    return payload.name.length > 80 ? '分类名称不能超过 80 个字符，已跳过' : null;
                }
            });
        }

        function deleteRows() {
            Hui.util.GridCrud.deleteRows({
                grid: m_grid,
                url: 'admin/video/categories',
                label: '视频分类',
                title: '删除视频分类',
                prompt: '先勾选要删除的分类',
                // Core 只按"有没有视频挂着"拦删除（403），页面没有使用计数，提示里说清可能失败的原因
                confirmText: '确定删除选中的 {0} 个分类？仍有视频归属的分类会被后端拒绝。',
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
