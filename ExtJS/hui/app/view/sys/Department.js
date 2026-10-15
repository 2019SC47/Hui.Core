/**
 * 部门管理：左侧一棵树（组织当根 + 其下部门混排），右侧列选中节点的直属下级。
 * 树在前端组装：Core 的 orgs 与 departments 都只返回扁平列表，没有树端点。
 * 增删改一律走 Hui.util.GridCrud（保存 POST、删除 DELETE），布局搭法照本项目 `sys/Org.js`。
 */
Ext.define('Hui.view.sys.Department', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-department',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.Api',
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Ext.tree.Panel'
    ],

    cls: 'hui-page',
    layout: 'border',

    initComponent: function () {
        var me = this,
            requiredMark = ' <span class="hui-required">*</span>',
            allRows = [],
            orgs = [],
            current = null,
            hintDefault = '在左侧选中组织或部门，右侧列出它的直属下级部门。';

        //#region 过滤控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 180,
                emptyText: '部门编码 / 名称',
                selectOnFocus: true
            }),
            S_OnlyEnabled = Ext.create('Ext.form.field.Checkbox', {
                boxLabel: '只看启用',
                hideLabel: true
            });
        //#endregion

        //#region 明细表
        var parentCombo = Ext.create('Ext.form.field.ComboBox', {
            editable: false,
            queryMode: 'local',
            displayField: 'name',
            valueField: 'id',
            store: { fields: ['id', 'name'] }
        });

        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'orgId', 'parentId', 'code', 'name', 'sort', 'enabled', 'remark'],
            proxy: {
                type: 'memory',
                enablePaging: true,
                reader: { type: 'json' }
            }
        });

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            region: 'center',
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
                emptyText: '先在左侧选中组织或部门，再点"新增"加一行',
                enableTextSelection: true
            },
            columns: [{
                text: '部门编码' + requiredMark,
                dataIndex: 'code',
                width: 150,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '部门编码必填', selectOnFocus: true }
            }, {
                text: '部门名称' + requiredMark,
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 180,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '部门名称必填', selectOnFocus: true }
            }, {
                text: '上级部门',
                dataIndex: 'parentId',
                width: 170,
                editor: parentCombo,
                renderer: function (value) {
                    var parent = value ? findRow(value) : null;

                    return parent ? Ext.String.htmlEncode(parent.name) : '<span class="hui-cell-sub">（顶级）</span>';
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
                text: '启用',
                dataIndex: 'enabled',
                width: 56,
                align: 'center'
            }, {
                text: '备注',
                dataIndex: 'remark',
                renderer: Hui.util.GridCrud.qtip,
                width: 220,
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
                margin: 0,
                padding: '4 6',
                items: [S_Keyword, S_OnlyEnabled, ' ', Ext.create('Ext.button.Button', {
                    text: '搜索',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: renderList
                }), Ext.create('Ext.button.Button', {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: Reset
                }), '->', Ext.create('Ext.button.Button', {
                    text: '新增',
                    iconCls: 'x-fa fa-plus',
                    ui: 'default-toolbar',
                    handler: addRow
                }), Ext.create('Ext.button.Button', {
                    text: '保存',
                    iconCls: 'x-fa fa-floppy-disk',
                    ui: 'default-toolbar',
                    handler: function (button) {
                        saveRows(button);
                    }
                }), Ext.create('Ext.button.Button', {
                    text: '删除',
                    iconCls: 'x-fa fa-trash',
                    ui: 'default-toolbar',
                    handler: deleteRows
                }), Ext.create('Ext.button.Button', {
                    text: '重载',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: LoadAll
                })]
            }]
        });
        //#endregion

        //#region 组织部门树
        var deptTree = Ext.create('Ext.tree.Panel', {
            region: 'west',
            title: '组织与部门',
            width: 280,
            minWidth: 240,
            maxWidth: 400,
            margin: '0 6 0 0',
            split: true,
            collapsible: false,
            rootVisible: false,
            useArrows: true,
            lines: false,
            scrollable: 'y',
            store: {
                type: 'tree',
                fields: ['kind', 'orgId', 'deptId', 'code'],
                root: { expanded: true, children: [] }
            },
            columns: [{
                xtype: 'treecolumn',
                text: '名称',
                dataIndex: 'text',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '编码',
                dataIndex: 'code',
                width: 90
            }],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                // 照 ESMS extend/TreeExpandBar：工具按钮只给图标 + tooltip，带文字在 280px 宽的树栏里太挤
                items: [{
                    xtype: 'button',
                    iconCls: 'x-fa fa-sync',
                    tooltip: '刷新组织与部门',
                    handler: LoadAll
                }, {
                    xtype: 'button',
                    iconCls: 'x-fa fa-angle-double-down',
                    tooltip: '全部展开',
                    handler: function () {
                        deptTree.expandAll();
                    }
                }, {
                    xtype: 'button',
                    iconCls: 'x-fa fa-angle-double-up',
                    tooltip: '全部折叠',
                    handler: function () {
                        deptTree.collapseAll();
                    }
                }]
            }],
            listeners: {
                // selectionchange 由 Ext.selection.Model 经 View、Panel 逐层转发，第二参是选中记录数组
                selectionchange: function (tree, selected) {
                    pickNode(selected && selected[0]);
                }
            }
        });
        //#endregion

        //#region 数据与树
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

        function sortRows(rows) {
            return rows.slice().sort(function (left, right) {
                return (left.sort || 0) - (right.sort || 0) || left.code.localeCompare(right.code);
            });
        }

        function buildDeptBranch(orgId, parentId) {
            return Ext.Array.map(sortRows(Ext.Array.filter(allRows, function (dept) {
                return dept.orgId === orgId && (dept.parentId || null) === (parentId || null);
            })), function (dept) {
                var children = buildDeptBranch(orgId, dept.id);

                return {
                    id: dept.id,
                    text: dept.name,
                    code: dept.code,
                    kind: 'dept',
                    orgId: orgId,
                    deptId: dept.id,
                    expanded: true,
                    leaf: children.length === 0,
                    children: children
                };
            });
        }

        function buildTreeData() {
            return Ext.Array.map(orgs, function (org) {
                var children = buildDeptBranch(org.id, null);

                return {
                    id: org.id,
                    text: org.name,
                    code: org.code,
                    kind: 'org',
                    orgId: org.id,
                    deptId: null,
                    iconCls: 'x-fa fa-building',
                    expanded: children.length <= 6,
                    leaf: children.length === 0,
                    children: children
                };
            });
        }

        // 重建树后按 id 找回原节点，避免刷新把用户的位置弄丢
        function reloadTree() {
            var selectedId = current ? (current.kind === 'org' ? current.orgId : current.deptId) : null,
                node;

            deptTree.setRootNode({ expanded: true, children: buildTreeData() });
            node = selectedId ? deptTree.getStore().getNodeById(selectedId) : null;
            if (!node) {
                node = deptTree.getStore().getRoot().childNodes[0] || null;
            }
            if (node) {
                deptTree.getSelectionModel().select(node);
            } else {
                current = null;
                renderList();
            }
        }

        function LoadAll() {
            deptTree.setLoading(true);

            return Promise.all([
                Hui.util.Api.request({ url: 'admin/system/orgs', method: 'GET' }),
                Hui.util.Api.request({ url: 'admin/system/departments', method: 'GET' })
            ]).then(function (result) {
                orgs = result[0] || [];
                allRows = result[1] || [];
                deptTree.setLoading(false);
                reloadTree();
            }).catch(function (error) {
                deptTree.setLoading(false);
                Ext.toast(error.title || '部门数据加载失败 (' + error.status + ')');
            });
        }

        function pickNode(node) {
            if (!node) {
                return;
            }
            current = {
                kind: node.get('kind'),
                orgId: node.get('orgId'),
                deptId: node.get('deptId'),
                text: node.get('text')
            };
            renderList();
        }
        //#endregion

        //#region 明细联动
        function Reset() {
            S_Keyword.reset();
            S_OnlyEnabled.reset();
            renderList();
        }

        function renderList() {
            var keyword = (S_Keyword.getValue() || '').trim().toLowerCase(),
                onlyEnabled = S_OnlyEnabled.getValue() === true;

            var rows = sortRows(Ext.Array.filter(allRows, function (row) {
                if (!current || row.orgId !== current.orgId) {
                    return false;
                }
                // 组织节点看直属的顶级部门，部门节点看它的下级
                if (current.kind === 'org' ? !!row.parentId : row.parentId !== current.deptId) {
                    return false;
                }
                if (onlyEnabled && row.enabled === false) {
                    return false;
                }
                return !keyword || (row.code + ' ' + row.name).toLowerCase().indexOf(keyword) > -1;
            }));

            // 内存 store 的数据必须经 proxy.setData 进入，loadData 后 loadPage 会读到空 proxy
            m_store.getProxy().setData(rows);
            m_store.loadPage(1);
            hintCmp.setHtml(current
                ? '「' + Ext.String.htmlEncode(current.text) + '」· 直属下级 ' + rows.length + ' 个部门'
                : hintDefault);
        }

        function addRow() {
            if (!current) {
                Ext.toast('先在左侧选中组织或部门');
                return;
            }
            Hui.util.GridCrud.insertRow(m_grid, {
                orgId: current.orgId,
                parentId: current.kind === 'dept' ? current.deptId : null,
                code: '',
                name: '',
                sort: 0,
                enabled: true,
                remark: null
            });
        }

        function buildPayload(record) {
            return {
                id: Hui.util.GridCrud.idOf(record),
                orgId: record.get('orgId'),
                parentId: record.get('parentId') || null,
                code: (record.get('code') || '').trim(),
                name: (record.get('name') || '').trim(),
                sort: record.get('sort') || 0,
                enabled: record.get('enabled') !== false,
                remark: (record.get('remark') || '').trim() || null
            };
        }

        // 上级候选只在同一组织内，且排除自己与自己的子孙，避免把部门挂到自己底下
        function fillParentCandidates(record) {
            var payload = buildPayload(record),
                excluded = collectDescendants(payload.id);

            parentCombo.getStore().setData(Ext.Array.merge(
                [{ id: null, name: '（顶级部门）' }],
                Ext.Array.map(Ext.Array.filter(allRows, function (row) {
                    return row.orgId === payload.orgId && excluded.indexOf(row.id) === -1;
                }), function (row) {
                    return { id: row.id, name: row.name + '（' + row.code + '）' };
                })));
        }

        function collectDescendants(id) {
            var result = [],
                pending = id ? [id] : [];

            while (pending.length) {
                var cursor = pending.pop();

                result.push(cursor);
                Ext.each(allRows, function (row) {
                    if (row.parentId === cursor) {
                        pending.push(row.id);
                    }
                });
            }
            return result;
        }

        function saveRows(button) {
            Hui.util.GridCrud.saveRows({
                grid: m_grid,
                url: 'admin/system/departments/save',
                label: '部门',
                button: button,
                reload: LoadAll,
                buildPayload: buildPayload,
                validate: function (payload) {
                    if (!payload.orgId) {
                        return '「' + (payload.name || '新行') + '」缺所属组织，已跳过';
                    }
                    if (!payload.code || !payload.name) {
                        return '「' + (payload.name || payload.code || '新行') + '」编码和名称必填，已跳过';
                    }
                    return null;
                }
            });
        }

        function deleteRows() {
            Hui.util.GridCrud.deleteRows({
                grid: m_grid,
                url: 'admin/system/departments',
                label: '部门',
                title: '删除部门',
                prompt: '先勾选要删除的部门',
                confirmText: '确定删除选中的 {0} 个部门？存在子部门或已挂员工时无法删除。',
                reload: LoadAll
            });
        }

        m_grid.on('beforeedit', function (editor, context) {
            if (context.column.dataIndex === 'parentId') {
                fillParentCandidates(context.record);
            }
        });
        //#endregion

        var hintCmp = Ext.create('Ext.Component', {
            cls: 'hui-page-head hui-page-desc',
            html: hintDefault
        });

        me.items = [deptTree, {
            region: 'center',
            xtype: 'panel',
            border: false,
            layout: {
                type: 'vbox',
                align: 'stretch'
            },
            items: [hintCmp, m_grid]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!allRows.length) {
                LoadAll();
            }
        });
    }
});
