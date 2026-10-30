Ext.define('Hui.view.erp.master.MaterialCategory', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-master-material-category',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 物料分类维护：Core 的路由叫 /material-categories/tree，实际返回带 parentId 的扁平清单，树在这里拼。
    // 只给"启用状态"这一个查询条件（服务端参数）：关键字过滤会把父级滤掉、树会断，不如不过滤
    initComponent: function () {
        var me = this,
            allRows = [],
            loadToken = 0,
            deletingId = null;

        //#region 查询控件
        var S_Enabled = Ext.create('Ext.form.field.ComboBox', {
                width: 100,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'true', text: '启用'}, {value: 'false', text: '停用'}]
                },
                value: ''
            });
        //#endregion

        //#region 加载失败提示
        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            margin: '0 0 12',
            listeners: {
                element: 'el',
                click: function (event, target) {
                    if (target && target.getAttribute('data-action') === 'retry') {
                        event.preventDefault();
                        LoadAll();
                    }
                }
            }
        });

        function showLoadError(error) {
            loadErrorCmp.setHtml('<i class="x-fa fa-triangle-exclamation"></i>' +
                Ext.String.htmlEncode(error.title || '请求失败 (' + error.status + ')') +
                (error.traceId ? ' · traceId ' + Ext.String.htmlEncode(error.traceId) : '') +
                '<a class="hui-link" href="#" data-action="retry">重试</a>');
            loadErrorCmp.show();
        }

        function hideLoadError() {
            loadErrorCmp.hide();
        }
        //#endregion

        //#region 树
        var tree = Ext.create('Ext.tree.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            rootVisible: false,
            useArrows: true,
            lines: false,
            scrollable: 'y',
            store: {
                type: 'tree',
                fields: ['id', 'code', 'sort', 'enabled'],
                root: { expanded: true, children: [] }
            },
            columns: [{
                xtype: 'treecolumn',
                text: '分类名称',
                dataIndex: 'text',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '分类编码',
                dataIndex: 'code',
                width: 150
            }, {
                text: '排序',
                dataIndex: 'sort',
                width: 70
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '操作', width: 110, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            listeners: {
                cellclick: function (view, cell, colIdx, record, tr, rowIndex, event) {
                    var target = event.getTarget('[data-act]', 10);

                    if (!target) {
                        return;
                    }
                    if (target.getAttribute('data-act') === 'edit') {
                        openEditor(record);
                    } else {
                        DeleteNode(record);
                    }
                }
            }
        });
        //#endregion

        //#region 数据与树组装
        function findByNode(record) {
            var id = record.get('id'),
                found = null;

            Ext.each(allRows, function (row) {
                if (row.id === id) {
                    found = row;
                    return false;
                }
            });
            return found;
        }

        function sortRows(rows) {
            return rows.slice().sort(function (left, right) {
                return (left.sort || 0) - (right.sort || 0) || left.code.localeCompare(right.code);
            });
        }

        function buildBranch(parentId) {
            return Ext.Array.map(sortRows(Ext.Array.filter(allRows, function (row) {
                return (row.parentId || null) === parentId;
            })), function (row) {
                var children = buildBranch(row.id);

                return {
                    id: row.id,
                    text: row.name,
                    code: row.code,
                    sort: row.sort,
                    enabled: row.enabled,
                    expanded: true,
                    leaf: children.length === 0,
                    children: children
                };
            });
        }

        // 重建树后按 id 找回原节点，避免刷新把用户的位置弄丢
        function reloadTree() {
            var selected = tree.getSelection()[0],
                keepId = selected && selected.get('id'),
                node;

            tree.setRootNode({ expanded: true, children: buildBranch(null) });
            node = keepId ? tree.getStore().getNodeById(keepId) : null;
            if (node) {
                tree.getSelectionModel().select(node);
            }
        }

        function LoadAll() {
            var enabled = S_Enabled.getValue() || '',
                token = ++loadToken;

            Hui.util.Api.request({
                url: 'admin/erp/material-categories/tree' + (enabled ? '?enabled=' + enabled : '')
            }).then(function (list) {
                // 连续切筛选时，先发出的旧响应不能覆盖最后一次的结果
                if (token !== loadToken) {
                    return;
                }
                allRows = list || [];
                hideLoadError();
                reloadTree();
            }, function (error) {
                if (token !== loadToken) {
                    return;
                }
                // 失败保留上一份树，避免把列表渲染成空
                showLoadError(error);
            });
        }

        function Reset() {
            S_Enabled.reset();
            LoadAll();
        }
        //#endregion

        //#region 编辑弹窗
        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 72,
                    msgTarget: 'under'
                },
                items: [{
                    name: 'code',
                    fieldLabel: '分类编码',
                    allowBlank: false,
                    maxLength: 50
                }, {
                    name: 'name',
                    fieldLabel: '分类名称',
                    allowBlank: false,
                    maxLength: 100
                }, {
                    name: 'parentId',
                    fieldLabel: '上级分类',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: [{value: null, text: '（不选，作为一级分类）'}]}
                }, {
                    name: 'sort',
                    fieldLabel: '排序',
                    xtype: 'numberfield',
                    decimalPrecision: 0,
                    value: 0
                }, {
                    name: 'enabled',
                    fieldLabel: '状态',
                    xtype: 'checkbox',
                    boxLabel: '启用',
                    inputValue: true,
                    uncheckedValue: false
                }]
            };
        }

        // 上级候选排除自己与自己的后代：Core 会以"分类上级不能是自己/不能形成循环"拒绝，这里直接不给
        function collectSelfAndDescendants(id) {
            var blocked = {},
                walk = function (parentId) {
                    Ext.each(allRows, function (row) {
                        if ((row.parentId || null) === parentId && !blocked[row.id]) {
                            blocked[row.id] = true;
                            walk(row.id);
                        }
                    });
                };

            blocked[id] = true;
            walk(id);
            return blocked;
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                parent = form.down('[name=parentId]'),
                blocked = isEdit ? collectSelfAndDescendants(record.get('id')) : {},
                win;

            parent.getStore().setData([{value: null, text: '（不选，作为一级分类）'}].concat(
                Ext.Array.map(sortRows(allRows), function (row) {
                    return { value: row.id, text: row.name + '（' + row.code + '）', blocked: !!blocked[row.id] };
                }).filter(function (item) {
                    return !item.blocked;
                })
            ));

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑物料分类 · ' + record.get('code') : '新增物料分类',
                width: 460,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存',
                    handler: function (button) {
                        Save(win, record, button, form);
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    code: record.get('code'),
                    name: record.get('text'),
                    sort: record.get('sort'),
                    enabled: record.get('enabled')
                });
                parent.setValue(findByNode(record).parentId);
            } else {
                form.getForm().setValues({sort: 0, enabled: true});
            }
            win.show();
        }

        function Save(win, record, button, form) {
            var basic = form.getForm(),
                values;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            values.id = record ? record.get('id') : null;
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/erp/material-categories/save',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('保存成功');
                win.close();
                LoadAll();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        function DeleteNode(record) {
            Ext.Msg.confirm('删除物料分类',
                '确定删除分类「' + Ext.String.htmlEncode(record.get('text')) + '」？有子分类或已挂物料时 Core 会拒绝删除，请改用停用。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    if (deletingId === record.get('id')) {
                        return;
                    }
                    deletingId = record.get('id');
                    Hui.util.Api.request({
                        url: 'admin/erp/material-categories/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        LoadAll();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    }).finally(function () {
                        deletingId = null;
                    });
                });
        }
        //#endregion

        //#region 工具条与主面板
        var searchBtn = Ext.create('Ext.button.Button', {
                text: '查询',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: LoadAll
            }),
            resetBtn = Ext.create('Ext.button.Button', {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: Reset
            }),
            addBtn = Ext.create('Ext.button.Button', {
                text: '新增分类',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openEditor(null);
                }
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Enabled, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [tree],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                items: [addBtn, '->', {
                    xtype: 'button',
                    iconCls: 'x-fa fa-angle-double-down',
                    tooltip: '全部展开',
                    handler: function () {
                        tree.expandAll();
                    }
                }, {
                    xtype: 'button',
                    iconCls: 'x-fa fa-angle-double-up',
                    tooltip: '全部折叠',
                    handler: function () {
                        tree.collapseAll();
                    }
                }]
            }]
        }];

        me.callParent(arguments);

        // 与 sys/Department 同：树没有分页，首次渲染直接加载
        me.on('afterRender', function () {
            if (!allRows.length) {
                LoadAll();
            }
        });
    }
});
