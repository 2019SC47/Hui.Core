Ext.define('Hui.view.sys.User', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-user',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.util.GridExport',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    userExportAvailable: true,
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 样板页：查询卡 + 表格卡，写法对齐 ERP_A MW 系列 query.js（单文件、闭包 handler、普通函数做 CRUD）
    initComponent: function () {
        var me = this, appliedSearch = null, pendingLoads = 0, exportBusy = false,
            exportController = null, appliedScope = null;

        function currentScope() {
            return Ext.encode([Hui.util.Session.getAccount(), Hui.util.Session.getOrgId(),
                Hui.util.Session.getBusinessSystem()]);
        }

        function checkScope() {
            if (appliedScope !== currentScope()) {
                appliedSearch = null;
            }
        }

        function updateExportButton() {
            if (exportBtn && !exportBtn.destroyed) {
                var permitted = window.AppPermissions && window.AppPermissions.can('system.user.export');
                exportBtn.setDisabled(!me.userExportAvailable || !permitted ||
                    !appliedSearch || pendingLoads > 0 || exportBusy);
            }
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '账号 / 登录名 / 姓名',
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
                    // 三态照 Core UserStates（0 停用 / 1 启用 / 2 已注销）。Core 明确要求不能把非 1 都显示成停用，
                    // 也不能把停用与注销合并成一个查询项：批量启用遇到注销账号是整批拒绝，混着筛等于自己给自己造 400。
                    data: [{value: '', text: '全部状态'}, {value: 1, text: '启用'}, {value: 0, text: '停用'}, {value: 2, text: '已注销'}]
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
                        ReloadGrid();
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
        // 服务端分页只认 pageIndex/pageSize，不支持客户端排序，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'account', 'loginName', 'name', 'state', 'lastLoginAt', 'remark'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/users'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {
                    type: 'json',
                    rootProperty: 'data.items',
                    totalProperty: 'data.totalCount'
                }
            },
            listeners: {
                beforeload: function (store, operation) {
                    checkScope();
                    var search = GetSearch();
                    operation.huiExportFilters = Ext.apply({}, search);
                    operation.huiExportScope = currentScope();
                    Ext.apply(store.proxy.extraParams, search);
                    pendingLoads++;
                    updateExportButton();
                },
                load: function (store, records, successful, operation) {
                    pendingLoads = Math.max(0, pendingLoads - 1);
                    if (successful) {
                        appliedScope = operation.huiExportScope;
                        appliedSearch = operation.huiExportScope === currentScope() ?
                            Ext.apply({}, operation.huiExportFilters) : null;
                        if (appliedSearch && (appliedSearch.state === '' || appliedSearch.state === null)) {
                            delete appliedSearch.state;
                        }
                        updateExportButton();
                        hideLoadError();
                        return;
                    }
                    updateExportButton();
                    showLoadError(Hui.util.Api.buildError(operation));
                }
            }
        });

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            selModel: {
                selType: 'checkboxmodel',
                ignoreRightMouseSelection: true
            },
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '账号',
                dataIndex: 'account',
                width: 150
            }, {
                text: '姓名',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 130
            }, {
                text: '登录名',
                dataIndex: 'loginName',
                width: 130,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '状态',
                dataIndex: 'state',
                width: 100,
                renderer: function (value) {
                    // 三态文案照 Core UserService 的显示映射（0 停用 / 1 启用 / 2 已注销），
                    // 非 1 一律显示"停用"会把已注销账号说成还能启用，而批量遇到已注销是整批拒绝
                    var text = value === 1 ? '启用' : value === 2 ? '已注销' : '停用';

                    return '<span class="hui-tag ' + (value === 1 ? 'hui-tag-ok' : 'hui-tag-off') + '">' + text + '</span>';
                }
            }, {
                text: '最后登录',
                dataIndex: 'lastLoginAt',
                width: 160,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
                }
            }, {
                text: '备注',
                dataIndex: 'remark',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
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
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_Keyword.reset();
            S_State.reset();
            Search();
        }

        function buildForm(isEdit) {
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
                    name: 'account',
                    fieldLabel: '账号',
                    allowBlank: false,
                    blankText: '请输入账号',
                    readOnly: isEdit
                }, {
                    name: 'loginName',
                    fieldLabel: '登录名',
                    emptyText: '留空则与账号相同'
                }, {
                    name: 'name',
                    fieldLabel: '姓名',
                    allowBlank: false,
                    blankText: '请输入姓名'
                }, {
                    name: 'password',
                    fieldLabel: '密码',
                    inputType: 'password',
                    allowBlank: isEdit,
                    blankText: '新增用户必须设置密码',
                    emptyText: isEdit ? '留空表示不修改' : '至少 6 位'
                }, {
                    xtype: 'combobox',
                    name: 'state',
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
                    xtype: 'textareafield',
                    name: 'remark',
                    fieldLabel: '备注',
                    height: 66
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm(isEdit)),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑用户 · ' + record.get('account') : '新增用户',
                width: 480,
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
                    account: record.get('account'),
                    loginName: record.get('loginName'),
                    name: record.get('name'),
                    state: record.get('state'),
                    remark: record.get('remark')
                });
                // Core 的 SaveAsync 遇到已注销账号一律拒绝（"账号已注销，不能通过编辑用户恢复"），
                // 这里把状态锁成只读，别让人在表单里改完才吃一次 403；资料与备注照常可编辑。
                if (record.get('state') === 2) {
                    var stateField = form.down('[name=state]');
                    stateField.setReadOnly(true);
                    stateField.setFieldLabel('状态（已注销账号不可恢复）');
                }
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
            if (record && !values.password) {
                delete values.password;
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/system/users/save',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('保存成功');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        function DeleteGrid(record) {
            Ext.Msg.confirm('删除用户',
                '确定删除账号「' + Ext.String.htmlEncode(record.get('account')) + '」？该操作不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/system/users/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }
        //#region 批量与导入导出
        function batchEnable() {
            // Core 没有 batch-state：启用与删除是两个入口、两个独立权限，入参都只有 ids
            Hui.util.GridCrud.batchAction({
                grid: m_grid,
                url: 'admin/system/users/batch-enable',
                label: '启用',
                prompt: '先勾选要启用的用户',
                reload: ReloadGrid
            });
        }

        function batchDelete() {
            Hui.util.GridCrud.batchAction({
                grid: m_grid,
                url: 'admin/system/users/batch-delete',
                label: '删除',
                prompt: '先勾选要删除的用户',
                confirmText: function (count) {
                    return '确定删除选中的 ' + count + ' 个账号？删除后不可恢复。';
                },
                reload: ReloadGrid
            });
        }

        function ExportUsers(button) {
            checkScope();
            updateExportButton();
            if (exportBusy || !appliedSearch || pendingLoads || !me.userExportAvailable ||
                    !window.AppPermissions || !window.AppPermissions.can('system.user.export')) {
                return;
            }
            var exportFilters = Ext.apply({}, appliedSearch), exportScope = currentScope();
            exportBusy = true;
            exportController = new window.AbortController();
            var signal = exportController.signal;
            function isCurrent() {
                return !me.destroyed && !signal.aborted && currentScope() === exportScope;
            }
            button.setDisabled(true).setText('导出中...');
            Hui.util.Api.request({url: 'admin/system/users/export-schema'}).then(function (schema) {
                if (!isCurrent()) {throw {name: 'AbortError'};}
                if (!Array.isArray(schema) || !schema.length || schema.some(function (column) {
                    return !column || typeof column.columnId !== 'string' || !column.columnId ||
                        ['text', 'number', 'dateTime'].indexOf(column.kind) === -1 ||
                        !Array.isArray(column.formatIds);
                })) {
                    throw {title: '无法读取可导出列，请刷新页面后重试。'};
                }
                return Hui.util.Api.download({
                    url: 'admin/system/users/export',
                    method: 'POST',
                    data: {
                        filters: exportFilters,
                        layout: Hui.util.GridExport.getLayout(m_grid,
                            schema.map(function (column) {return column.columnId;}))
                    },
                    safeToReplay: true,
                    signal: signal,
                    isCurrent: isCurrent,
                    fileName: '用户.xlsx'
                });
            }).then(function () {
                if (!me.destroyed) {Ext.toast('Excel 文件已生成，请查看浏览器下载。');}
            }).catch(function (error) {
                if (error.name !== 'AbortError' && !me.destroyed) {
                    Ext.toast(error.title || '暂时无法导出，请稍后重试。');
                }
            }).then(function () {
                exportBusy = false;
                exportController = null;
                if (!button.destroyed) {button.setText('导出');}
                updateExportButton();
            });
        }

        //#endregion

        // 操作列是文字链接，按 data-act 分派（actioncolumn 在本版本不渲染纯文字项）
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else {
                DeleteGrid(record);
            }
        });
        //#endregion

        //#region 工具条与主面板
        var searchBtn = Ext.create('Ext.button.Button', {
                text: '查询',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: Search
            }),
            resetBtn = Ext.create('Ext.button.Button', {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: Reset
            }),
            addBtn = Ext.create('Ext.button.Button', {
                text: '新增用户',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openEditor(null);
                }
            }),
            deleteBtn = Ext.create('Ext.button.Button', {
                text: '批量删除',
                iconCls: 'x-fa fa-trash',
                ui: 'default-toolbar',
                // Core 已发布 batch-delete：一次 POST、独立权限码，system.user 或启用权限都不能代替它。
                // 命中当前登录账号或有效管理员是整批拒绝，前端不预判、不剔除，也不退回逐条单删。
                disabled: !(window.AppPermissions && window.AppPermissions.can('system.user.batch-delete')),
                tooltip: '一次请求删除勾选的账号；含本人或有效管理员时整批不执行',
                handler: batchDelete
            }),
            enableBtn = Ext.create('Ext.button.Button', {
                text: '批量启用',
                iconCls: 'x-fa fa-check',
                ui: 'default-toolbar',
                disabled: !(window.AppPermissions && window.AppPermissions.can('system.user.batch-enable')),
                tooltip: '一次请求启用勾选的账号；已注销账号不能启用，混入时整批不执行',
                handler: batchEnable
            }),
            importBtn = Ext.create('Ext.button.Button', {
                text: '导入',
                iconCls: 'x-fa fa-upload',
                ui: 'default-toolbar',
                disabled: true,
                tooltip: '导入尚未开放，请先使用新增用户'
            }),
            exportBtn = Ext.create('Ext.button.Button', {
                text: '导出',
                iconCls: 'x-fa fa-download',
                ui: 'default-toolbar',
                disabled: true,
                tooltip: '查询成功后，按已查询条件导出全部匹配用户的当前可见列（最多5000行）',
                handler: function (button) {
                    ExportUsers(button);
                }
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_State, searchBtn, resetBtn]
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
                items: ['->', addBtn, deleteBtn, '-', enableBtn, '-', importBtn, exportBtn]
            }]
        }];

        me.callParent(arguments);
        me.on('beforedestroy', function () {
            appliedSearch = null;
            appliedScope = null;
            if (exportController) {exportController.abort();}
        });
    }
});
