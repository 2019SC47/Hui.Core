/**
 * 接口权限项：Core 的 api-actions 只给全量 List（无分页、无过滤参数），
 * 且 `SaveApiActionInput` 只收 id / name / permissionCode / enabled —— 控制器、动作、路由、鉴权方式
 * 是同步接口时扫出来的，页面只能看不能改，所以这里既没有"新增"也没有"删除"。
 * 页面范式照 `sys/Config.js`：单张行内编辑 Grid + 按控制器分组 + 顶部一条工具栏。
 */
Ext.define('Hui.view.sys.ApiAction', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-apiaction',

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
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '控制器 / 路由 / 名称 / 权限码',
                selectOnFocus: true
            }),
            S_OnlyEnabled = Ext.create('Ext.form.field.Checkbox', {
                boxLabel: '只看启用',
                hideLabel: true
            });
        //#endregion

        //#region 主表
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            groupField: 'controller',
            fields: ['id', 'name', 'controller', 'action', 'httpMethod', 'url', 'authType',
                'roleCode', 'permissionCode', 'enabled'],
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
                groupHeaderTpl: '{name} · {rows.length} 个接口'
            }],
            viewConfig: {
                deferEmptyText: false,
                emptyText: '接口结构由 Core 同步进来，这里只标注名称、权限码与是否启用',
                enableTextSelection: true
            },
            columns: [{
                text: '方法',
                dataIndex: 'httpMethod',
                width: 76,
                renderer: function (value) {
                    return '<span class="hui-cell-sub">' + Ext.String.htmlEncode(value || '') + '</span>';
                }
            }, {
                text: '路由',
                dataIndex: 'url',
                width: 300,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return Ext.String.htmlEncode(value || '');
                })
            }, {
                text: '动作',
                dataIndex: 'action',
                width: 150,
                renderer: function (value) {
                    return '<span class="hui-cell-sub">' + Ext.String.htmlEncode(value || '') + '</span>';
                }
            }, {
                text: '接口名称' + requiredMark,
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 170,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '接口名称必填', selectOnFocus: true }
            }, {
                text: '权限码',
                dataIndex: 'permissionCode',
                width: 200,
                editor: { xtype: 'textfield', selectOnFocus: true },
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">未标注</span>';
                }
            }, {
                text: '鉴权',
                dataIndex: 'authType',
                width: 110,
                renderer: function (value, meta, record) {
                    var role = record.get('roleCode');

                    return Ext.String.htmlEncode(value || '') + (role ? ' · ' + Ext.String.htmlEncode(role) : '');
                }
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
                onlyEnabled = S_OnlyEnabled.getValue() === true;

            // 内存 store 的数据必须经 proxy.setData 进入，loadData 后 loadPage 会读到空 proxy
            m_store.getProxy().setData(Ext.Array.filter(allRows, function (row) {
                if (onlyEnabled && row.enabled === false) {
                    return false;
                }
                return !keyword || (row.controller + ' ' + row.action + ' ' + row.url + ' ' +
                    row.name + ' ' + (row.permissionCode || '')).toLowerCase().indexOf(keyword) > -1;
            }));
            m_store.loadPage(1);
        }

        function applyReset() {
            S_Keyword.reset();
            S_OnlyEnabled.reset();
            applySearch();
        }

        function LoadAll() {
            return Hui.util.Api.request({
                url: 'admin/system/api-actions',
                method: 'GET'
            }).then(function (list) {
                allRows = list || [];
                applySearch();
            }).catch(function (error) {
                Ext.toast(error.title || '接口清单加载失败 (' + error.status + ')');
            });
        }

        function buildPayload(record) {
            return {
                // 这张表没有新增，行一定来自服务端，id 直接取即可
                id: record.get('id'),
                name: (record.get('name') || '').trim(),
                permissionCode: (record.get('permissionCode') || '').trim() || null,
                enabled: record.get('enabled') !== false
            };
        }

        function saveRows(button) {
            Hui.util.GridCrud.saveRows({
                grid: m_grid,
                url: 'admin/system/api-actions/save',
                label: '接口标注',
                button: button,
                reload: LoadAll,
                buildPayload: buildPayload,
                validate: function (payload) {
                    return payload.name ? null : '接口名称必填，已跳过';
                }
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
            saveBtn = Ext.create('Ext.button.Button', {
                text: '保存',
                iconCls: 'x-fa fa-floppy-disk',
                ui: 'default-toolbar',
                handler: function (button) {
                    saveRows(button);
                }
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
                items: [S_Keyword, S_OnlyEnabled, ' ', searchBtn, resetBtn, '->', saveBtn, reloadBtn]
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
