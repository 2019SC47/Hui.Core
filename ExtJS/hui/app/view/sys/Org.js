Ext.define('Hui.view.sys.Org', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-org',

    requires: [
        'Hui.util.Api',
        'Ext.tree.Panel',
        'Ext.window.MessageBox'
    ],

    cls: 'hui-page',
    layout: 'border',

    // 参照 ERP_A MW 系列 query.js：一页一文件、局部控件变量、闭包 handler、普通函数做 CRUD，
    // 不建 ViewController / ViewModel / reference，页面结构在最后组装。
    initComponent: function () {
        var me = this,
            orgs = [],
            mode = null,
            currentId = null,
            loaded = false,
            hintDefault = '选择左侧组织进行编辑，或点“新增”在所选节点下建子组织。';

        //#region 数据加载
        // Core 的 orgs 接口只返回扁平 parentId 列表，没有树端点，树在前端组装
        function loadData() {
            orgTree.setLoading(true);

            return Hui.util.Api.request({
                url: 'admin/system/orgs',
                method: 'GET'
            }).then(function (list) {
                orgs = list || [];
                orgTree.setRootNode({
                    expanded: true,
                    children: buildBranches(null)
                });
                orgTree.setLoading(false);
                fillParentCombo(null);
                return orgs;
            }).catch(function (error) {
                orgTree.setLoading(false);
                Ext.toast(error.title || '组织列表加载失败 (' + error.status + ')');
            });
        }

        function buildBranches(parentId) {
            return Ext.Array.map(Ext.Array.filter(orgs, function (org) {
                return (org.parentId || null) === (parentId || null);
            }), function (org) {
                var children = buildBranches(org.id);

                return {
                    id: org.id,
                    text: org.name,
                    code: org.code,
                    expanded: true,
                    leaf: children.length === 0,
                    children: children
                };
            });
        }

        function findOrg(id) {
            var found = null;

            Ext.each(orgs, function (org) {
                if (org.id === id) {
                    found = org;
                    return false;
                }
            });
            return found;
        }
        //#endregion

        //#region 上级候选
        function collectBranch(id, accumulator) {
            accumulator[id] = true;
            Ext.each(orgs, function (org) {
                if (org.parentId === id && !accumulator[org.id]) {
                    collectBranch(org.id, accumulator);
                }
            });
            return accumulator;
        }

        // 编辑时排除自己和自己的全部子孙，避免挂成环
        function fillParentCombo(excludeIds) {
            var data = [{ value: '', text: '（顶级组织）' }];

            Ext.each(orgs, function (org) {
                if (!excludeIds || !excludeIds[org.id]) {
                    data.push({ value: org.id, text: org.name });
                }
            });
            parentCombo.getStore().loadData(data, false);
        }
        //#endregion

        //#region 编辑表单
        var parentCombo = Ext.create('Ext.form.field.ComboBox', {
            name: 'parentId',
            fieldLabel: '上级组织',
            editable: false,
            queryMode: 'local',
            displayField: 'text',
            valueField: 'value',
            store: {
                fields: ['value', 'text'],
                data: [{ value: '', text: '（顶级组织）' }]
            },
            value: ''
        });

        var orgForm = Ext.create('Ext.form.Panel', {
            bodyPadding: 20,
            border: false,
            disabled: true,
            defaults: {
                xtype: 'textfield',
                labelWidth: 84,
                labelAlign: 'right',
                anchor: '100%',
                margin: '0 0 14',
                width: 460,
                msgTarget: 'under'
            },
            items: [parentCombo, {
                name: 'code',
                fieldLabel: '组织编码',
                allowBlank: false,
                blankText: '请输入组织编码'
            }, {
                name: 'name',
                fieldLabel: '组织名称',
                allowBlank: false,
                blankText: '请输入组织名称'
            }, {
                name: 'type',
                fieldLabel: '实体性质',
                emptyText: '如 总公司 / 事业群 / 分公司'
            }, {
                xtype: 'numberfield',
                name: 'sort',
                fieldLabel: '排序',
                minValue: 0,
                allowDecimals: false,
                value: 0
            }, {
                xtype: 'checkboxfield',
                name: 'enabled',
                fieldLabel: '启用',
                inputValue: true,
                uncheckedValue: false,
                checked: true
            }, {
                xtype: 'textareafield',
                name: 'remark',
                fieldLabel: '备注',
                height: 66
            }]
        });
        //#endregion

        //#region 组织树
        var orgTree = Ext.create('Ext.tree.Panel', {
            region: 'west',
            title: '组织',
            width: 300,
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
                width: 90
            }],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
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
                // selectionchange 由 Ext.selection.Model 经 View、Panel 逐层转发，第二参是选中记录数组；
                // TreeStore 的 id 走 idProperty，取值用 getId() 而不是 get('id')
                selectionchange: function (tree, selected) {
                    edit(selected && selected[0]);
                }
            }
        });
        //#endregion

        //#region 各种方法
        function selectedOrg() {
            var node = orgTree.getSelectionModel().getSelection()[0];

            return node ? findOrg(node.getId()) : null;
        }

        function setEditorEnabled(enabled) {
            saveBtn.setDisabled(!enabled);
            resetBtn.setDisabled(!enabled);
            deleteBtn.setDisabled(!enabled);
            orgForm.setDisabled(!enabled);
        }

        function edit(node) {
            var org = node ? findOrg(node.getId()) : null;

            if (!org) {
                return;
            }
            mode = 'edit';
            currentId = org.id;
            fillParentCombo(collectBranch(org.id, {}));
            orgForm.getForm().setValues({
                parentId: org.parentId || '',
                code: org.code,
                name: org.name,
                type: org.type || '',
                sort: org.sort || 0,
                enabled: org.enabled !== false,
                remark: org.remark || ''
            });
            setEditorEnabled(true);
            hintCmp.setHtml('正在编辑「' + Ext.String.htmlEncode(org.name) + '」');
        }

        function add() {
            var parent = selectedOrg();

            mode = 'create';
            currentId = null;
            fillParentCombo(null);
            orgForm.reset();
            orgForm.getForm().setValues({
                parentId: parent ? parent.id : '',
                enabled: true,
                sort: 0
            });
            setEditorEnabled(true);
            hintCmp.setHtml(parent
                ? '在「' + Ext.String.htmlEncode(parent.name) + '」下新建组织'
                : '新建顶级组织');
        }

        function resetForm() {
            if (mode === 'create') {
                add();
            } else {
                edit(orgTree.getSelectionModel().getSelection()[0]);
            }
        }

        function selectOrg(id) {
            var node = orgTree.getStore().getNodeById(id);

            if (node) {
                orgTree.getSelectionModel().select(node);
            }
        }

        function save(button) {
            var values = orgForm.getValues(),
                savedId;

            if (!orgForm.isValid()) {
                return;
            }
            values.id = mode === 'edit' ? currentId : null;
            values.parentId = values.parentId || null;
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/system/orgs/save',
                method: 'POST',
                data: values
            }).then(function (id) {
                savedId = id;
                Ext.toast('保存成功');
                return loadData();
            }).then(function () {
                selectOrg(savedId);
            }).catch(function (error) {
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            }).then(function () {
                button.setDisabled(false).setText('保存');
            });
        }

        function remove() {
            var node = orgTree.getSelectionModel().getSelection()[0];

            if (!node) {
                return;
            }
            Ext.Msg.confirm('删除组织',
                '确定删除组织「' + node.get('text') + '」？存在下级组织时无法删除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/system/orgs/' + node.getId(),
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
                cls: 'hui-btn-primary',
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
                cls: 'hui-page-desc',
                html: hintDefault
            });
        //#endregion

        //#region 主面板
        me.items = [orgTree, {
            region: 'center',
            xtype: 'panel',
            border: false,
            layout: {
                type: 'vbox',
                align: 'stretch'
            },
            items: [{
                xtype: 'container',
                cls: 'hui-page-head',
                layout: {
                    type: 'vbox',
                    align: 'start'
                },
                defaults: {
                    xtype: 'component'
                },
                items: [{
                    html: '<div class="hui-page-title">组织管理</div>'
                }, hintCmp]
            }, orgForm],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'bottom',
                ui: 'footer',
                items: ['->', resetBtn, deleteBtn, saveBtn]
            }]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!loaded) {
                loaded = true;
                loadData();
            }
        });
        //#endregion
    }
});
