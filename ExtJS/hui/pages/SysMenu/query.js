// 运行期动态页：外壳按菜单 component `dyn:SysMenu` 加载本文件，再调用全局工厂
// SysMenu_Query(tabConfig) 取面板。tabConfig 由外壳给出（id / title / closable / 面包屑字段），
// 必须在 Ext.create 时并进根面板——组件事后改 id 不会重新登记，页签复用会失效。
// 页面范式照 ESMS_CP `Pages/Sys/Menu/view.js`：单张行内编辑 Grid + 按上级分组 + 顶部一条工具栏。
var SysMenu_Query = function (tabConfig) {
    var systemCode = window.AppConfig.auth.systemCode,
        requiredMark = ' <span class="hui-required">*</span>',
        allRows = [];

    //#region 搜索控件
    var S_Keyword = Ext.create('Hui.component.ClearText', {
            width: 200,
            emptyText: '菜单编码 / 名称',
            selectOnFocus: true
        }),
        S_OnlyEnabled = Ext.create('Ext.form.field.Checkbox', {
            boxLabel: '只看启用',
            hideLabel: true
        });
    //#endregion

    //#region 主表
    // Core 的 menus 只给按 sort 排序的扁平列表，分组名与过滤都在前端算
    var m_store = Ext.create('Ext.data.JsonStore', {
        pageSize: 50,
        groupField: 'parentName',
        fields: ['id', 'parentId', 'code', 'name', 'route', 'component', 'icon',
            'sort', 'visible', 'enabled', 'parentName'],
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
            { ptype: 'hui-gridlayout', layoutKey: 'm_grid' },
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
            onlyEnabled = S_OnlyEnabled.getValue() === true;

        var rows = Ext.Array.map(Ext.Array.filter(allRows, function (row) {
            if (onlyEnabled && row.enabled === false) {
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

    function addRow() {
        var record = m_store.insert(0, {
            id: null,
            parentId: null,
            code: '',
            name: '',
            route: '',
            component: '',
            icon: '',
            sort: 0,
            visible: true,
            enabled: true,
            parentName: '未保存'
        })[0];

        // 新行要先过一遍视图刷新才拿得到单元格，同一步里直接 startEdit 会定位失败
        Ext.defer(function () {
            m_grid.editingPlugin.startEdit(record, m_grid.down('gridcolumn[dataIndex=code]'));
        }, 50);
        return record;
    }

    function buildPayload(record) {
        return {
            id: record.get('id') || null,
            parentId: record.get('parentId') || null,
            systemCode: systemCode,
            code: (record.get('code') || '').trim(),
            name: (record.get('name') || '').trim(),
            route: (record.get('route') || '').trim() || null,
            component: (record.get('component') || '').trim() || null,
            icon: (record.get('icon') || '').trim() || null,
            sort: record.get('sort') || 0,
            visible: record.get('visible') !== false,
            enabled: record.get('enabled') !== false
        };
    }

    // Core 的 SaveAsync 只校验父级存在且同系统，不做环检测；成环会让 my-tree 丢掉整条分支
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

    function saveRows(button) {
        var payloads = [];

        Ext.each(m_store.getModified(), function (record) {
            var payload = buildPayload(record);

            if (!payload.code || !payload.name) {
                Ext.toast('「' + (payload.name || payload.code || '新行') + '」编码和名称必填，已跳过');
                return;
            }
            if (payload.id && createsCycle(payload)) {
                Ext.toast('「' + payload.name + '」的上级不能是自己的下级，已跳过');
                return;
            }
            payloads.push(payload);
        });

        if (!payloads.length) {
            Ext.toast('没有待保存的修改');
            return;
        }
        button.setDisabled(true).setText('保存中...');
        postRows(payloads).then(function () {
            Ext.toast('已保存 ' + payloads.length + ' 项');
            return LoadAll();
        }).catch(function (error) {
            Ext.toast(error.title || '保存失败 (' + error.status + ')');
        }).then(function () {
            button.setDisabled(false).setText('保存');
        });
    }

    // Core 的 menus/save 一次一条，逐条串起来发，避免并发写同一棵树互相看不到
    function postRows(payloads) {
        var chain = Ext.Promise.resolve();

        Ext.each(payloads, function (payload) {
            chain = chain.then(function () {
                return Hui.util.Api.request({
                    url: 'admin/system/menus/save',
                    method: 'POST',
                    data: payload
                });
            });
        });
        return chain;
    }

    function deleteRows() {
        var selected = m_grid.getSelectionModel().getSelection(),
            saved = Ext.Array.filter(selected, function (record) {
                return !!record.get('id');
            });

        if (!selected.length) {
            Ext.toast('先勾选要删除的菜单');
            return;
        }
        Ext.Msg.confirm('删除菜单',
            '确定删除选中的 ' + selected.length + ' 个菜单？存在子菜单时无法删除。',
            function (choice) {
                var chain;

                if (choice !== 'yes') {
                    return;
                }
                chain = Ext.Promise.resolve();
                Ext.each(saved, function (record) {
                    chain = chain.then(function () {
                        return Hui.util.Api.request({
                            url: 'admin/system/menus/' + record.get('id'),
                            method: 'DELETE'
                        });
                    });
                });
                chain.then(function () {
                    Ext.toast('已删除');
                    return LoadAll();
                }).catch(function (error) {
                    Ext.toast(error.title || '删除失败 (' + error.status + ')');
                });
            });
    }

    // 上级候选要在进入编辑前拿到最新清单，刚新增的菜单也能被选为父级
    m_grid.on('beforeedit', function (context) {
        if (context.column.dataIndex === 'parentId') {
            parentCombo.getStore().setData(Ext.Array.merge(
                [{ id: null, name: '（顶级菜单）' }],
                Ext.Array.map(allRows, function (row) {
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
            iconCls: 'x-fa fa-rotate',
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
            items: [S_Keyword, S_OnlyEnabled, ' ', searchBtn, '->', addBtn, saveBtn, deleteBtn, reloadBtn]
        }]
    }, tabConfig));

    query_panel.on('afterRender', function () {
        if (!allRows.length) {
            LoadAll();
        }
    });
    //#endregion

    return query_panel;
};
