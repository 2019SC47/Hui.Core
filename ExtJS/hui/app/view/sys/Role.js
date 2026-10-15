Ext.define('Hui.view.sys.Role', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-role',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.form.field.Tag',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 写法对齐 ERP_A MW 系列 query.js（单文件、闭包 handler、普通函数做 CRUD）。
    // 与用户页的关键差异：Core 的 GET /roles 返回全量 List 没有分页包装，所以走本地分页。
    initComponent: function () {
        var me = this;

        //#region 全局变量
        var allRows = [];
        //#endregion

        //#region 依赖数据源
        var fixedRoleStore = Ext.create('Ext.data.Store', {
            fields: ['id', 'code', 'name'],
            proxy: { type: 'memory', reader: {type: 'json', rootProperty: 'items'} }
        });

        // 权限目录缓存：Core 的 permission-catalog 是只读全量目录，一个页面会话内不必重复拉
        var permCatalog = null;

        function fixedRoleName(id) {
            var found = fixedRoleStore.findRecord('id', id);

            return found ? found.get('name') : id;
        }

        function loadCatalog() {
            if (permCatalog) {
                return Ext.Promise.resolve(permCatalog);
            }
            return Hui.util.Api.request({url: 'admin/system/menus/permission-catalog'}).then(function (list) {
                permCatalog = list || [];
                return permCatalog;
            });
        }

        // 目录 → 树：业务系统节点没有权限码，所以不给 checked（渲染出来就没有复选框）；
        // 页面项与动作项都要能勾，也都要落库——只交叶子会让整个页面从菜单树里消失（Core API基础约定 目录段）
        function catalogChildren(groups) {
            return Ext.Array.map(groups || [], function (group) {
                return {
                    text: group.businessSystemName,
                    children: Ext.Array.map(group.items || [], function (page) {
                        return {
                            text: page.name + '（' + page.code + '）',
                            code: page.code,
                            checked: false,
                            children: Ext.Array.map(page.children || [], function (action) {
                                return {
                                    text: action.name + '（' + action.code + '）',
                                    code: action.code,
                                    checked: false,
                                    leaf: true
                                };
                            })
                        };
                    })
                };
            });
        }
        //#endregion

        //#region 搜索栏
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '编码 / 名称 / 描述',
                selectOnFocus: true
            }),
            S_State = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 1, text: '启用'}, {value: 0, text: '停用'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                state: S_State.getValue() === undefined ? '' : S_State.getValue()
            };
        }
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

        //#region 主表
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'code', 'name', 'description', 'enabled', 'fixedRoleIds', 'permCodes'],
            proxy: {
                type: 'memory',
                enablePaging: true,
                reader: {type: 'json'}
            },
            listeners: {
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation));
                }
            }
        });

        // Core 一次返回全量，过滤在页面做。数据必须经 proxy.setData 交给 memory proxy：
        // 用 store.loadData 灌进去的话，随后 loadPage 会从空的 proxy 读到 0 条
        function applySearch() {
            var cond = GetSearch(),
                rows = Ext.Array.filter(allRows, function (row) {
                    var haystack = row.code + row.name + (row.description || '');

                    if (cond.keyword && haystack.indexOf(cond.keyword) < 0) {
                        return false;
                    }
                    if (cond.state !== '' && (cond.state === '1') !== !!row.enabled) {
                        return false;
                    }
                    return true;
                });

            m_store.getProxy().setData(rows);
            m_store.loadPage(1);
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '编码',
                dataIndex: 'code',
                width: 140
            }, {
                text: '名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 150
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 100,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '固定角色',
                dataIndex: 'fixedRoleIds',
                width: 170,
                renderer: function (value) {
                    return value && value.length ? Ext.String.htmlEncode(Ext.Array.map(value, fixedRoleName).join('、')) : '—';
                }
            }, {
                text: '权限码',
                dataIndex: 'permCodes',
                width: 90,
                renderer: function (value) {
                    return value && value.length ? value.length + ' 项' : '—';
                }
            }, {
                text: '描述',
                dataIndex: 'description',
                flex: 1,
                renderer: function (value, metaData) {
                    Hui.util.GridCrud.qtip(value, metaData);
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '操作', width: 108, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 各种方法
        function Reset() {
            S_Keyword.reset();
            S_State.reset();
            LoadAll();
        }

        // Core 一次返回全量：查询即重新拉一遍，避免与后端状态脱节，过滤在 applySearch 里做
        function LoadAll() {
            Hui.util.Api.request({url: 'admin/system/roles'}).then(function (list) {
                allRows = list || [];
                applySearch();
            }).catch(function (error) {
                showLoadError(error);
            });
        }

        function buildForm(isEdit, catalog) {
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
                    fieldLabel: '编码',
                    allowBlank: false,
                    blankText: '请输入角色编码',
                    readOnly: isEdit
                }, {
                    name: 'name',
                    fieldLabel: '名称',
                    allowBlank: false,
                    blankText: '请输入角色名称'
                }, {
                    xtype: 'combobox',
                    name: 'enabled',
                    fieldLabel: '状态',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: 1, text: '启用'}, {value: 0, text: '停用'}]
                    },
                    value: 1
                }, {
                    xtype: 'tagfield',
                    name: 'fixedRoleIds',
                    fieldLabel: '固定角色',
                    displayField: 'name',
                    valueField: 'id',
                    queryMode: 'local',
                    store: fixedRoleStore,
                    emptyText: '选择内置固定角色',
                    msgTarget: 'under'
                }, {
                    // tagfield 换成一棵只读目录树：候选项来自 Core 的 permission-catalog，
                    // 页面项与动作项分层显示，勾选结果在 SaveGrid 里收扁平数组提交
                    xtype: 'treepanel',
                    title: '权限码',
                    height: 260,
                    border: false,
                    rootVisible: false,
                    useArrows: true,
                    lines: false,
                    scrollable: 'y',
                    columns: [{
                        xtype: 'treecolumn',
                        text: '业务系统 / 页面 / 动作',
                        dataIndex: 'text',
                        flex: 1,
                        renderer: Hui.util.GridCrud.qtip
                    }],
                    store: {
                        type: 'tree',
                        fields: ['code'],
                        root: {
                            expanded: true,
                            children: catalogChildren(catalog)
                        }
                    }
                }, {
                    xtype: 'textareafield',
                    name: 'description',
                    fieldLabel: '描述',
                    height: 66
                }]
            };
        }

        function EditWin(record) {
            var isEdit = !!record;

            // 目录是只读全量，第一次打开后缓存；拿不到目录就不开窗，避免勾完保存把权限清空
            loadCatalog().then(function (catalog) {
                OpenEditWin(record, isEdit, catalog);
            }).catch(function (error) {
                Ext.toast(error.title || '权限目录加载失败 (' + error.status + ')');
            });
        }

        function OpenEditWin(record, isEdit, catalog) {
            var form = Ext.create(buildForm(isEdit, catalog)),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑角色 · ' + record.get('name') : '新增角色',
                width: 520,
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
                        SaveGrid(win, record, button, form);
                    }
                }]
            });

            if (isEdit) {
                var permCodes = record.get('permCodes') || [];

                form.getForm().setValues({
                    code: record.get('code'),
                    name: record.get('name'),
                    enabled: record.get('enabled') ? 1 : 0,
                    description: record.get('description')
                });
                // tagfield 的数组值必须逐字段回填，setValues 走的是提交格式的字符串
                form.down('[name=fixedRoleIds]').setValue(record.get('fixedRoleIds') || []);
                form.down('treepanel').getRootNode().cascadeBy(function (node) {
                    if (node.get('code') && Ext.Array.indexOf(permCodes, node.get('code')) >= 0) {
                        node.set('checked', true);
                    }
                });
            }
            win.show();
        }

        function SaveGrid(win, record, button, form) {
            var basic = form.getForm(),
                data;

            if (!basic.isValid()) {
                return;
            }
            data = {
                id: record ? record.get('id') : null,
                code: basic.findField('code').getValue(),
                name: basic.findField('name').getValue(),
                description: basic.findField('description').getValue() || null,
                enabled: basic.findField('enabled').getValue() === 1,
                // SaveRoleInput 带这两个数组字段，不显式提交会把角色原有配置清空
                fixedRoleIds: basic.findField('fixedRoleIds').getValue() || [],
                // sys_role_permission 就是一维码集合：勾了什么交什么，页面项不过滤掉
                permCodes: Ext.Array.map(form.down('treepanel').getChecked(), function (node) {
                    return node.get('code');
                })
            };
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/system/roles/save',
                method: 'POST',
                data: data
            }).then(function () {
                Ext.toast('保存成功');
                win.close();
                LoadAll();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        function DeleteGrid(record) {
            Ext.Msg.confirm('删除角色',
                '确定删除角色「' + Ext.String.htmlEncode(record.get('name')) + '」？该操作不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/system/roles/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        LoadAll();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }

        // 操作列是文字链接，按 data-act 分派（actioncolumn 在本版本不渲染纯文字项）
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                EditWin(record);
            } else {
                DeleteGrid(record);
            }
        });
        //#endregion

        //#region 工具条与主面板
        var queryBtn = Ext.create('Ext.button.Button', {
                text: '查询',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: applySearch
            }),
            resetBtn = Ext.create('Ext.button.Button', {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: Reset
            }),
            addBtn = Ext.create('Ext.button.Button', {
                text: '新增角色',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    EditWin(null);
                }
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_State, queryBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: [addBtn]
            }]
        }];

        me.callParent(arguments);

        //#region 数据加载
        // 依赖数据源先就位，否则固定角色列的 renderer 反查不到名称
        Hui.util.Api.request({url: 'admin/system/roles/fixed'}).then(function (list) {
            fixedRoleStore.loadData(list || []);
        });
        LoadAll();
        //#endregion
    }
});
