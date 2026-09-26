/**
 * 部门管理：Core 的 departments 只给扁平 parentId 列表，层级在前端算。
 * 页面范式照 ESMS_CP `Pages/Sys/Dept` 与本项目 `pages/SysMenu/query.js`：
 * 单张行内编辑 Grid + 按上级部门分组 + 顶部一条工具栏，不建 ViewController/ViewModel。
 */
Ext.define('Hui.view.sys.Department', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-department',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: ['Hui.util.Api', 'Hui.component.ClearText'],

    cls: 'hui-page',
    layout: 'fit',

    initComponent: function () {
        var me = this,
            requiredMark = ' <span class="hui-required">*</span>',
            allRows = [],
            orgs = [];

        //#region 搜索控件
        var S_Org = Ext.create('Ext.form.field.ComboBox', {
                width: 200,
                emptyText: '全部组织',
                editable: false,
                queryMode: 'local',
                displayField: 'name',
                valueField: 'id',
                store: { fields: ['id', 'name'] }
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 180,
                emptyText: '部门编码 / 名称',
                selectOnFocus: true
            }),
            S_OnlyEnabled = Ext.create('Ext.form.field.Checkbox', {
                boxLabel: '只看启用',
                hideLabel: true
            });
        //#endregion

        //#region 主表
        var parentCombo = Ext.create('Ext.form.field.ComboBox', {
            editable: false,
            queryMode: 'local',
            displayField: 'name',
            valueField: 'id',
            store: { fields: ['id', 'name'] }
        });

        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 50,
            groupField: 'parentName',
            fields: ['id', 'orgId', 'parentId', 'code', 'name', 'sort', 'enabled', 'remark', 'parentName', 'orgName'],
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
                emptyText: '点"新增"加一行，单击单元格直接改，改完点"保存"',
                enableTextSelection: true
            },
            columns: [{
                text: '部门编码' + requiredMark,
                dataIndex: 'code',
                width: 140,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '部门编码必填', selectOnFocus: true }
            }, {
                text: '部门名称' + requiredMark,
                dataIndex: 'name',
                width: 170,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '部门名称必填', selectOnFocus: true }
            }, {
                text: '所属组织',
                dataIndex: 'orgId',
                width: 170,
                renderer: function (value) {
                    var org = findOrg(value);

                    return org ? Ext.String.htmlEncode(org.name) : '<span class="hui-cell-sub">未保存</span>';
                }
            }, {
                text: '上级部门',
                dataIndex: 'parentId',
                width: 160,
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
                width: 200,
                editor: { xtype: 'textfield', selectOnFocus: true }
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

        function loadOrgs() {
            return Hui.util.Api.request({
                url: 'admin/system/orgs',
                method: 'GET'
            }).then(function (list) {
                orgs = list || [];
                S_Org.getStore().setData(Ext.Array.map(orgs, function (org) {
                    return { id: org.id, name: org.name };
                }));
            });
        }

        function applySearch() {
            var orgId = S_Org.getValue(),
                keyword = (S_Keyword.getValue() || '').trim().toLowerCase(),
                onlyEnabled = S_OnlyEnabled.getValue() === true;

            var rows = Ext.Array.map(Ext.Array.filter(allRows, function (row) {
                if (orgId && row.orgId !== orgId) {
                    return false;
                }
                if (onlyEnabled && row.enabled === false) {
                    return false;
                }
                return !keyword || (row.code + ' ' + row.name).toLowerCase().indexOf(keyword) > -1;
            }), function (row) {
                var parent = row.parentId ? findRow(row.parentId) : null;

                return Ext.apply({
                    parentName: parent ? parent.name : (findOrg(row.orgId) || { name: '顶级部门' }).name + ' · 顶级'
                }, row);
            });

            m_store.getProxy().setData(rows);
            m_store.loadPage(1);
        }

        function LoadAll() {
            return Promise.all([loadOrgs(), Hui.util.Api.request({
                url: 'admin/system/departments',
                method: 'GET'
            })]).then(function (result) {
                allRows = result[1] || [];
                applySearch();
            }).catch(function (error) {
                Ext.toast(error.title || '部门列表加载失败 (' + error.status + ')');
            });
        }

        function addRow() {
            var orgId = S_Org.getValue() || (orgs.length ? orgs[0].id : null);

            m_store.insert(0, {
                id: null,
                orgId: orgId,
                parentId: null,
                code: '',
                name: '',
                sort: 0,
                enabled: true,
                remark: null,
                parentName: '未保存'
            });
            m_grid.scrollTo(0, 0);
        }

        function buildPayload(record) {
            return {
                id: record.get('id') || null,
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
                var current = pending.pop();

                result.push(current);
                Ext.each(allRows, function (row) {
                    if (row.parentId === current) {
                        pending.push(row.id);
                    }
                });
            }
            return result;
        }

        function saveRows(button) {
            var payloads = [];

            Ext.each(m_store.getModified(), function (record) {
                var payload = buildPayload(record);

                if (!payload.orgId) {
                    Ext.toast('「' + (payload.name || '新行') + '」缺所属组织，已跳过');
                    return;
                }
                if (!payload.code || !payload.name) {
                    Ext.toast('「' + (payload.name || payload.code || '新行') + '」编码和名称必填，已跳过');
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

        function postRows(payloads) {
            var chain = Ext.Promise.resolve();

            Ext.each(payloads, function (payload) {
                chain = chain.then(function () {
                    return Hui.util.Api.request({
                        url: 'admin/system/departments/save',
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
                Ext.toast('先勾选要删除的部门');
                return;
            }
            Ext.Msg.confirm('删除部门',
                '确定删除选中的 ' + selected.length + ' 个部门？存在子部门或已挂员工时无法删除。',
                function (choice) {
                    var chain;

                    if (choice !== 'yes') {
                        return;
                    }
                    chain = Ext.Promise.resolve();
                    Ext.each(saved, function (record) {
                        chain = chain.then(function () {
                            return Hui.util.Api.request({
                                url: 'admin/system/departments/' + record.get('id'),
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

        m_grid.on('beforeedit', function (context) {
            if (context.column.dataIndex === 'parentId') {
                fillParentCandidates(context.record);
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

        Ext.apply(me, {
            items: [m_grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [S_Org, S_Keyword, S_OnlyEnabled, ' ', searchBtn, '->', addBtn, saveBtn, deleteBtn, reloadBtn]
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
