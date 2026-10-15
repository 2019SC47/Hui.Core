// 运行期动态页：外壳按菜单 component `dyn:SysMenu` 加载本文件，再调用全局工厂
// SysMenu_Query(tabConfig) 取面板。tabConfig 由外壳给出（id / title / closable / 面包屑字段），
// 必须在 Ext.create 时并进根面板——组件事后改 id 不会重新登记，页签复用会失效。
// 页面范式照 ESMS_CP `Pages/Sys/Menu/view.js`：单张行内编辑 Grid + 按上级分组 + 顶部一条工具栏。
var SysMenu_Query = function (tabConfig) {
    var systemCode = window.AppConfig.auth.systemCode,
        requiredMark = ' <span class="hui-required">*</span>',
        businessSystems = [],
        allRows = [];

    //#region 搜索控件
    var S_Keyword = Ext.create('Hui.component.ClearText', {
            width: 200,
            emptyText: '菜单编码 / 名称',
            selectOnFocus: true
        }),
        S_BusinessSystem = Ext.create('Ext.form.field.ComboBox', {
            width: 150,
            editable: false,
            queryMode: 'local',
            displayField: 'name',
            valueField: 'code',
            store: { fields: ['code', 'name'], data: [] }
        }),
        S_OnlyEnabled = Ext.create('Ext.form.field.Checkbox', {
            boxLabel: '只看启用',
            hideLabel: true
        });
    //#endregion

    // 顶部筛选框与单元格编辑器不能共用实例：Ext 会把组件从一处搬走，另一处就没了编辑器
    var bsEditor = Ext.create('Ext.form.field.ComboBox', {
        editable: false,
        queryMode: 'local',
        displayField: 'name',
        valueField: 'code',
        store: { fields: ['code', 'name'], data: [] }
    });

    function businessNameOf(code) {
        var found = Ext.Array.findBy(businessSystems, function (item) {
            return item.code === code;
        });

        return found ? found.name : (code || '');
    }

    //#region 主表
    // Core 的 menus 只给按 sort 排序的扁平列表，分组名与过滤都在前端算
    var m_store = Ext.create('Ext.data.JsonStore', {
        pageSize: 50,
        groupField: 'parentName',
        fields: ['id', 'parentId', 'code', 'name', 'route', 'component', 'icon',
            'sort', 'visible', 'enabled', 'parentName', 'businessSystemCode', 'permissionCode'],
        proxy: {
            type: 'memory',
            enablePaging: true,
            reader: { type: 'json' }
        }
    });

    var parentCombo = Ext.create('Ext.form.field.ComboBox', {
        editable: false,
        queryMode: 'local',
        displayField: 'name',
        valueField: 'id',
        store: { fields: ['id', 'name'] }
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
            { ptype: 'pLayout', layoutKey: 'm_grid', allowColumnPermission: true, allowGroupColumnPermission: true },
            { ptype: 'cellediting', clicksToEdit: 1 }
        ],
        features: [{
            ftype: 'grouping',
            groupHeaderTpl: '{name} · {rows.length} 项',
            startCollapsed: false
        }],
        viewConfig: {
            emptyText: '点"新增"加一行，单击单元格直接改，改完点"保存"',
            enableTextSelection: true
        },
        columns: [{
            text: '菜单编码' + requiredMark,
            dataIndex: 'code',
            width: 190,
            editor: { xtype: 'textfield', allowBlank: false, blankText: '菜单编码必填', selectOnFocus: true }
        }, {
            text: '菜单名称' + requiredMark,
            dataIndex: 'name',
            width: 160,
            editor: { xtype: 'textfield', allowBlank: false, blankText: '菜单名称必填', selectOnFocus: true }
        }, {
            text: '上级菜单',
            dataIndex: 'parentId',
            width: 170,
            editor: parentCombo,
            renderer: function (value) {
                var parent = value ? findRow(value) : null;

                return parent ? Ext.String.htmlEncode(parent.name)
                    : '<span class="hui-cell-sub">（顶级）</span>';
            }
        }, {
            text: '路由',
            dataIndex: 'route',
            width: 160,
            editor: { xtype: 'textfield', selectOnFocus: true }
        }, {
            text: '页面组件',
            dataIndex: 'component',
            width: 180,
            editor: { xtype: 'textfield', selectOnFocus: true }
        }, {
            text: '图标',
            dataIndex: 'icon',
            width: 150,
            editor: { xtype: 'textfield', selectOnFocus: true },
            renderer: function (value) {
                return value ? '<i class="' + Ext.String.htmlEncode(value) + '"></i> <span class="hui-cell-sub">' +
                    Ext.String.htmlEncode(value) + '</span>' : '';
            }
        }, {
            xtype: 'numbercolumn',
            text: '排序',
            dataIndex: 'sort',
            width: 70,
            format: '0',
            editor: { xtype: 'numberfield', allowDecimals: false, minValue: 0 }
        }, {
            xtype: 'checkcolumn',
            text: '显示',
            dataIndex: 'visible',
            width: 56,
            align: 'center'
        }, {
            xtype: 'checkcolumn',
            text: '启用',
            dataIndex: 'enabled',
            width: 56,
            align: 'center'
        }, {
            text: '业务系统',
            dataIndex: 'businessSystemCode',
            width: 110,
            editor: bsEditor,
            renderer: function (value) {
                return Ext.String.htmlEncode(businessNameOf(value));
            }
        }, {
            text: '权限码',
            dataIndex: 'permissionCode',
            width: 170,
            editor: { xtype: 'textfield', selectOnFocus: true },
            renderer: function (value, metaData) {
                // Core 的 NormalizePermissionCode：留空即回落菜单编码，表格里直接把回落值显示出来
                if (!value) {
                    metaData.tdCls = (metaData.tdCls || '') + ' hui-cell-sub';
                    return '同编码';
                }
                return Ext.String.htmlEncode(value);
            }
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
    function findRow(id) {
        var found = null;

        Ext.each(allRows, function (row) {
            if (row.id === id) {
                found = row;
                return false;
            }
        });
        return found;
    }

    function applySearch() {
        var keyword = (S_Keyword.getValue() || '').trim().toLowerCase(),
            business = S_BusinessSystem.getValue(),
            onlyEnabled = S_OnlyEnabled.getValue() === true;

        var rows = Ext.Array.map(Ext.Array.filter(allRows, function (row) {
            if (onlyEnabled && row.enabled === false) {
                return false;
            }
            if (business && row.businessSystemCode !== business) {
                return false;
            }
            return !keyword || (row.code + ' ' + row.name).toLowerCase().indexOf(keyword) > -1;
        }), function (row) {
            var parent = row.parentId ? findRow(row.parentId) : null;

            return Ext.apply({
                parentName: parent ? parent.name : '顶级菜单'
            }, row);
        });

        // 内存 store 的数据必须经 proxy.setData 进入，loadData 后 loadPage 会读到空 proxy
        m_store.getProxy().setData(rows);
        m_store.loadPage(1);
    }

    function LoadAll() {
        return Hui.util.Api.request({
            url: 'admin/system/menus?systemCode=' + systemCode,
            method: 'GET'
        }).then(function (list) {
            allRows = list || [];
            applySearch();
        }).catch(function (error) {
            Ext.toast(error.title || '菜单列表加载失败 (' + error.status + ')');
        });
    }

    // 域清单来自 business-systems（全部启用域），不是 my-business-systems：
    // 维护页要能把菜单挂到任意启用域，可进入范围只约束左栏能看到什么
    function LoadBusinessSystems() {
        return Hui.util.Api.request({
            url: 'admin/system/menus/business-systems',
            method: 'GET'
        }).then(function (list) {
            businessSystems = list || [];
            S_BusinessSystem.getStore().loadData(businessSystems);
            bsEditor.getStore().loadData(businessSystems);
            S_BusinessSystem.setValue(Hui.util.Session.getBusinessSystem() || null);
        }).catch(function (error) {
            Ext.toast(error.title || '业务系统清单加载失败 (' + error.status + ')');
        });
    }

    function addRow() {
        withCrud(function (crud) {
            crud.insertRow(m_grid, {
                parentId: null,
                code: '',
                name: '',
                route: '',
                component: '',
                icon: '',
                sort: 0,
                visible: true,
                enabled: true,
                // 新行默认落在顶部筛选的那个域，没筛就落当前工作域
                businessSystemCode: S_BusinessSystem.getValue() || Hui.util.Session.getBusinessSystem() || 'platform',
                permissionCode: '',
                parentName: '未保存'
            });
        });
    }

    function buildPayload(record) {
        return {
            id: Hui.util.GridCrud.idOf(record),
            parentId: record.get('parentId') || null,
            systemCode: systemCode,
            businessSystemCode: record.get('businessSystemCode') || 'platform',
            code: (record.get('code') || '').trim(),
            permissionCode: (record.get('permissionCode') || '').trim() || null,
            name: (record.get('name') || '').trim(),
            route: (record.get('route') || '').trim() || null,
            component: (record.get('component') || '').trim() || null,
            icon: (record.get('icon') || '').trim() || null,
            sort: record.get('sort') || 0,
            visible: record.get('visible') !== false,
            enabled: record.get('enabled') !== false
        };
    }

    // Core 的 SaveAsync 也会拒环（`不能把菜单移动到自己的下级菜单。`），这里先本地拦一遍：
    // 保存是按行串行提交的，等第三行才撞 403 会留下半批已改的数据
    function createsCycle(payload) {
        var parents = {},
            seen = {},
            cursor;

        Ext.each(allRows, function (row) {
            parents[row.id] = row.parentId || null;
        });
        parents[payload.id] = payload.parentId;

        cursor = payload.parentId;
        while (cursor && !seen[cursor]) {
            if (cursor === payload.id) {
                return true;
            }
            seen[cursor] = true;
            cursor = parents[cursor];
        }
        return false;
    }

    // 动态页是运行期才 loadScript 进来的，公共件得先 require 到手再用
    function withCrud(run) {
        Ext.require('Hui.util.GridCrud', function () {
            run(Hui.util.GridCrud);
        });
    }

    function saveRows(button) {
        withCrud(function (crud) {
            crud.saveRows({
                grid: m_grid,
                url: 'admin/system/menus/save',
                label: '菜单',
                button: button,
                reload: LoadAll,
                buildPayload: buildPayload,
                validate: function (payload) {
                    if (!payload.code || !payload.name) {
                        return '「' + (payload.name || payload.code || '新行') + '」编码和名称必填，已跳过';
                    }
                    if (payload.id && createsCycle(payload)) {
                        return '「' + payload.name + '」的上级不能是自己的下级，已跳过';
                    }
                    return null;
                }
            });
        });
    }

    function deleteRows() {
        withCrud(function (crud) {
            crud.deleteRows({
                grid: m_grid,
                url: 'admin/system/menus',
                label: '菜单',
                title: '删除菜单',
                prompt: '先勾选要删除的菜单',
                confirmText: '确定删除选中的 {0} 个菜单？存在子菜单时无法删除。',
                reload: LoadAll
            });
        });
    }

    // 上级候选要在进入编辑前拿到最新清单，刚新增的菜单也能被选为父级；
    // Core 要求父子同客户端同业务系统，跨域选父级只会在保存时被拒
    // beforeedit 的签名是 (editor, context)，context 是 Ext.grid.CellContext，列在 context.column 上
    m_grid.on('beforeedit', function (editor, context) {
        if (context.column.dataIndex === 'parentId') {
            var domain = context.record.get('businessSystemCode');

            parentCombo.getStore().setData(Ext.Array.merge(
                [{ id: null, name: '（顶级菜单）' }],
                Ext.Array.map(Ext.Array.filter(allRows, function (row) {
                    return row.businessSystemCode === domain;
                }), function (row) {
                    return { id: row.id, name: row.name + '（' + row.code + '）' };
                })));
        }
    });
    //#endregion

    //#region 工具条与主面板
    var searchBtn = Ext.create('Ext.button.Button', {
            text: '搜索',
            iconCls: 'x-fa fa-search',
            ui: 'default-toolbar',
            handler: applySearch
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

    var query_panel = Ext.create('Ext.panel.Panel', Ext.apply({
        cls: 'hui-page',
        border: false,
        bodyBorder: false,
        padding: 0,
        bodyPadding: 0,
        layout: 'fit',
        items: [m_grid],
        dockedItems: [{
            xtype: 'toolbar',
            dock: 'top',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, ' ', S_BusinessSystem, ' ', S_OnlyEnabled, ' ', searchBtn, '->', addBtn, saveBtn, deleteBtn, reloadBtn]
        }]
    }, tabConfig));

    query_panel.on('afterRender', function () {
        if (allRows.length) {
            return;
        }
        // 域清单先到位，否则首屏渲染出来的 businessSystemCode 列只有编码没有名称
        LoadBusinessSystems().then(LoadAll);
    });
    //#endregion

    return query_panel;
};
