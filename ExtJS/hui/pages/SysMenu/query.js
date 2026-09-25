// 运行期动态页：外壳按菜单 component `dyn:SysMenu` 加载本文件，再调用全局工厂
// SysMenu_Query(tabConfig) 取面板。tabConfig 由外壳给出（id / title / closable / 面包屑字段），
// 必须在 Ext.create 时并进根面板——组件事后改 id 不会重新登记，页签复用会失效。
// 与 Hui.view 编译类的区别：不进 class manifest，新增或改完刷新即可，不用重启 sencha app watch。
var SysMenu_Query = function (tabConfig) {
    var systemCode = window.AppConfig.auth.systemCode,
        menus = [],
        mode = null,
        currentId = null,
        loaded = false,
        hintDefault = '选择左侧菜单进行编辑，或点“新增”在所选节点下建子菜单。';

    //#region 数据加载
    // Core 的 menus 接口按 Sort 返回扁平列表，父子靠 parentId，树在前端组装
    function loadData() {
        menuTree.setLoading(true);

        return Hui.util.Api.request({
            url: 'admin/system/menus?systemCode=' + systemCode,
            method: 'GET'
        }).then(function (list) {
            menus = list || [];
            menuTree.setRootNode({
                expanded: true,
                children: buildBranches(null)
            });
            menuTree.setLoading(false);
            fillParentCombo(null);
            return menus;
        }).catch(function (error) {
            menuTree.setLoading(false);
            Ext.toast(error.title || '菜单列表加载失败 (' + error.status + ')');
        });
    }

    function buildBranches(parentId) {
        return Ext.Array.map(Ext.Array.filter(menus, function (item) {
            return (item.parentId || null) === (parentId || null);
        }), function (item) {
            var children = buildBranches(item.id);

            return {
                id: item.id,
                text: item.name,
                code: item.code,
                expanded: true,
                leaf: children.length === 0,
                children: children
            };
        });
    }

    function findMenu(id) {
        var found = null;

        Ext.each(menus, function (item) {
            if (item.id === id) {
                found = item;
                return false;
            }
        });
        return found;
    }
    //#endregion

    //#region 上级候选
    function collectBranch(id, accumulator) {
        accumulator[id] = true;
        Ext.each(menus, function (item) {
            if (item.parentId === id && !accumulator[item.id]) {
                collectBranch(item.id, accumulator);
            }
        });
        return accumulator;
    }

    // 编辑时排除自己和自己的全部子孙，挂成环会让菜单树直接丢分支
    function fillParentCombo(excludeIds) {
        var data = [{ value: '', text: '（顶级菜单）' }];

        Ext.each(menus, function (item) {
            if (!excludeIds || !excludeIds[item.id]) {
                data.push({ value: item.id, text: item.name });
            }
        });
        parentCombo.getStore().loadData(data, false);
    }
    //#endregion

    //#region 编辑表单
    var parentCombo = Ext.create('Ext.form.field.ComboBox', {
        name: 'parentId',
        fieldLabel: '上级菜单',
        editable: false,
        queryMode: 'local',
        displayField: 'text',
        valueField: 'value',
        store: {
            fields: ['value', 'text'],
            data: [{ value: '', text: '（顶级菜单）' }]
        },
        value: ''
    });

    var menuForm = Ext.create('Ext.form.Panel', {
        bodyPadding: 20,
        border: false,
        disabled: true,
        defaults: {
            xtype: 'textfield',
            labelWidth: 84,
            labelAlign: 'right',
            anchor: '100%',
            margin: '0 0 14',
            width: 480,
            msgTarget: 'under'
        },
        items: [parentCombo, {
            name: 'code',
            fieldLabel: '菜单编码',
            allowBlank: false,
            blankText: '请输入菜单编码',
            emptyText: '如 system.menu'
        }, {
            name: 'name',
            fieldLabel: '菜单名称',
            allowBlank: false,
            blankText: '请输入菜单名称'
        }, {
            name: 'route',
            fieldLabel: '路由',
            emptyText: '如 sys/menu，决定浏览器 hash'
        }, {
            name: 'component',
            fieldLabel: '页面组件',
            emptyText: '编译类写 sys/User；动态页写 dyn:SysMenu',
            tooltip: 'dyn: 前缀对应 pages/<名称>/query.js 里的全局工厂 <名称>_Query'
        }, {
            name: 'icon',
            fieldLabel: '图标',
            emptyText: '如 x-fa fa-bars'
        }, {
            xtype: 'numberfield',
            name: 'sort',
            fieldLabel: '排序',
            minValue: 0,
            allowDecimals: false,
            value: 0
        }, {
            xtype: 'checkboxfield',
            name: 'visible',
            fieldLabel: '显示',
            inputValue: true,
            uncheckedValue: false,
            checked: true
        }, {
            xtype: 'checkboxfield',
            name: 'enabled',
            fieldLabel: '启用',
            inputValue: true,
            uncheckedValue: false,
            checked: true
        }]
    });
    //#endregion

    //#region 菜单树
    var menuTree = Ext.create('Ext.tree.Panel', {
        region: 'west',
        title: '菜单',
        width: 300,
        minWidth: 260,
        maxWidth: 420,
        margin: '0 6 0 0',
        split: true,
        collapsible: false,
        rootVisible: false,
        useArrows: true,
        lines: false,
        scrollable: 'y',
        store: {
            type: 'tree',
            root: { expanded: true, children: [] }
        },
        columns: [{
            xtype: 'treecolumn',
            text: '名称',
            dataIndex: 'text',
            flex: 1
        }, {
            text: '编码',
            dataIndex: 'code',
            width: 120
        }],
        dockedItems: [{
            xtype: 'toolbar',
            dock: 'top',
            ui: 'transparent',
            cls: 'hui-action-toolbar',
            items: [{
                xtype: 'button',
                text: '刷新',
                iconCls: 'x-fa fa-rotate',
                handler: loadData
            }, '->', {
                xtype: 'button',
                text: '新增',
                iconCls: 'x-fa fa-plus',
                handler: add
            }]
        }],
        listeners: {
            selectionchange: function (tree, selected) {
                edit(selected && selected[0]);
            }
        }
    });
    //#endregion

    //#region 各种方法
    function setEditorEnabled(enabled) {
        saveBtn.setDisabled(!enabled);
        resetBtn.setDisabled(!enabled);
        deleteBtn.setDisabled(!enabled);
        menuForm.setDisabled(!enabled);
    }

    function edit(node) {
        var item = node ? findMenu(node.getId()) : null;

        if (!item) {
            return;
        }
        mode = 'edit';
        currentId = item.id;
        fillParentCombo(collectBranch(item.id, {}));
        menuForm.getForm().setValues({
            parentId: item.parentId || '',
            code: item.code,
            name: item.name,
            route: item.route || '',
            component: item.component || '',
            icon: item.icon || '',
            sort: item.sort || 0,
            visible: item.visible !== false,
            enabled: item.enabled !== false
        });
        setEditorEnabled(true);
        hintCmp.setHtml('正在编辑「' + Ext.String.htmlEncode(item.name) + '」');
    }

    function add() {
        var parent = selectedMenu();

        mode = 'create';
        currentId = null;
        fillParentCombo(null);
        menuForm.reset();
        menuForm.getForm().setValues({
            parentId: parent ? parent.id : '',
            visible: true,
            enabled: true,
            sort: 0
        });
        setEditorEnabled(true);
        hintCmp.setHtml(parent
            ? '在「' + Ext.String.htmlEncode(parent.name) + '」下新建菜单'
            : '新建顶级菜单');
    }

    function selectedMenu() {
        var node = menuTree.getSelectionModel().getSelection()[0];

        return node ? findMenu(node.getId()) : null;
    }

    function resetForm() {
        if (mode === 'create') {
            add();
        } else {
            edit(menuTree.getSelectionModel().getSelection()[0]);
        }
    }

    function selectMenu(id) {
        var node = menuTree.getStore().getNodeById(id);

        if (node) {
            menuTree.getSelectionModel().select(node);
        }
    }

    function save(button) {
        var values = menuForm.getValues(),
            savedId;

        if (!menuForm.isValid()) {
            return;
        }
        values.id = mode === 'edit' ? currentId : null;
        values.parentId = values.parentId || null;
        values.systemCode = systemCode;
        button.setDisabled(true).setText('保存中...');

        Hui.util.Api.request({
            url: 'admin/system/menus/save',
            method: 'POST',
            data: values
        }).then(function (id) {
            savedId = id;
            Ext.toast('保存成功');
            return loadData();
        }).then(function () {
            selectMenu(savedId);
        }).catch(function (error) {
            Ext.toast(error.title || '保存失败 (' + error.status + ')');
        }).then(function () {
            button.setDisabled(false).setText('保存');
        });
    }

    function remove() {
        var node = menuTree.getSelectionModel().getSelection()[0];

        if (!node) {
            return;
        }
        Ext.Msg.confirm('删除菜单',
            '确定删除菜单「' + node.get('text') + '」？存在子菜单时无法删除。',
            function (choice) {
                if (choice !== 'yes') {
                    return;
                }
                Hui.util.Api.request({
                    url: 'admin/system/menus/' + node.getId(),
                    method: 'DELETE'
                }).then(function () {
                    Ext.toast('已删除');
                    mode = null;
                    currentId = null;
                    setEditorEnabled(false);
                    hintCmp.setHtml(hintDefault);
                    return loadData();
                }).catch(function (error) {
                    Ext.toast(error.title || '删除失败 (' + error.status + ')');
                });
            });
    }
    //#endregion

    //#region 底部按钮
    var saveBtn = Ext.create('Ext.button.Button', {
            text: '保存',
            disabled: true,
            handler: function (button) {
                save(button);
            }
        }),
        resetBtn = Ext.create('Ext.button.Button', {
            text: '重置',
            disabled: true,
            handler: resetForm
        }),
        deleteBtn = Ext.create('Ext.button.Button', {
            text: '删除',
            iconCls: 'x-fa fa-trash',
            disabled: true,
            handler: remove
        }),
        hintCmp = Ext.create('Ext.Component', {
            cls: 'hui-page-head hui-page-desc',
            html: hintDefault
        });
    //#endregion

    //#region 主面板
    var query_panel = Ext.create('Ext.panel.Panel', Ext.apply({
        cls: 'hui-page',
        border: false,
        bodyBorder: false,
        padding: 0,
        bodyPadding: 0,
        layout: 'border',
        items: [menuTree, {
            region: 'center',
            xtype: 'panel',
            border: false,
            layout: {
                type: 'vbox',
                align: 'stretch'
            },
            items: [hintCmp, menuForm],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'bottom',
                ui: 'footer',
                cls: 'hui-action-toolbar',
                items: ['->', resetBtn, deleteBtn, saveBtn]
            }]
        }]
    }, tabConfig));

    query_panel.on('afterRender', function () {
        if (!loaded) {
            loaded = true;
            loadData();
        }
    });
    //#endregion

    return query_panel;
};
