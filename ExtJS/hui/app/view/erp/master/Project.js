Ext.define('Hui.view.erp.master.Project', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.erp-master-project',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 项目维护：字段与 Core 的 ErpProjectDto / SaveErpProjectInput 对齐。
    // 负责人候选只给"当前组织 + 在职"的员工，这正是 Core SaveProjectAsync 的校验集合；
    // 换组织后列表和候选都会跟着变（Core 的 ERP 主数据按 Token 的 OrgId 隔离）
    initComponent: function () {
        var me = this,
            employeeMap = {},
            managerCandidates = [];

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '项目编号 / 名称',
                selectOnFocus: true
            }),
            S_Enabled = Ext.create('Ext.form.field.ComboBox', {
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

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                enabled: S_Enabled.getValue() === undefined ? '' : S_Enabled.getValue()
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
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'projectNo', 'name', 'managerUserId', 'startDate', 'endDate', 'enabled', 'description'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/erp/projects'),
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
                beforeload: function (store) {
                    Ext.apply(store.proxy.extraParams, GetSearch());
                },
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation));
                }
            }
        });

        function formatDate(value) {
            return value ? Ext.Date.format(new Date(value), 'Y-m-d') : '—';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '项目编号',
                dataIndex: 'projectNo',
                width: 150
            }, {
                text: '项目名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 180
            }, {
                text: '负责人',
                dataIndex: 'managerUserId',
                width: 120,
                renderer: function (value) {
                    if (!value) {
                        return '—';
                    }
                    return Ext.String.htmlEncode(employeeMap[value] || value);
                }
            }, {
                text: '开始日期',
                dataIndex: 'startDate',
                width: 105,
                renderer: formatDate
            }, {
                text: '结束日期',
                dataIndex: 'endDate',
                width: 105,
                renderer: formatDate
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '说明',
                dataIndex: 'description',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '操作', width: 140, menuDisabled: true,
                renderer: function (value, meta, record) {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="toggle">' + (record.get('enabled') ? '停用' : '启用') + '</a>' +
                        '<span class="hui-col-sep">|</span><a class="hui-link" data-act="delete">删除</a>';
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
            S_Enabled.reset();
            Search();
        }

        // Core 的负责人存的是 SEmployee.UserId，所以候选按当前组织的在职员工组装
        function loadManagers() {
            return Hui.util.Api.request({
                url: 'admin/system/employees?orgId=' + encodeURIComponent(Hui.util.Session.getOrgId()) +
                    '&state=1&pageIndex=1&pageSize=200'
            }).then(function (page) {
                var rows = (page && page.items) || [];

                employeeMap = {};
                managerCandidates = [];
                Ext.each(rows, function (emp) {
                    employeeMap[emp.userId] = emp.name;
                    managerCandidates.push({ value: emp.userId, text: emp.name + '（' + emp.employeeNo + '）' });
                });
                m_grid.getView().refresh();
            }, function () {
                // 员工清单拉不到只影响负责人下拉与列回显，项目本身照常浏览
            });
        }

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
                    name: 'projectNo',
                    fieldLabel: '项目编号',
                    allowBlank: false,
                    blankText: '请输入项目编号',
                    maxLength: 50
                }, {
                    name: 'name',
                    fieldLabel: '项目名称',
                    allowBlank: false,
                    blankText: '请输入项目名称',
                    maxLength: 200
                }, {
                    // 候选在页面 afterrender 时按当前组织拉一次，见 loadManagers
                    xtype: 'combobox',
                    name: 'managerUserId',
                    fieldLabel: '负责人',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    xtype: 'datefield',
                    name: 'startDate',
                    fieldLabel: '开始日期',
                    format: 'Y-m-d'
                }, {
                    xtype: 'datefield',
                    name: 'endDate',
                    fieldLabel: '结束日期',
                    format: 'Y-m-d'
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
                        data: [{value: true, text: '启用'}, {value: false, text: '停用'}]
                    },
                    value: true
                }, {
                    xtype: 'textareafield',
                    name: 'description',
                    fieldLabel: '说明',
                    maxLength: 1000,
                    height: 66
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                manager = form.down('[name=managerUserId]'),
                win;

            manager.getStore().setData(managerCandidates);

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑项目 · ' + record.get('projectNo') : '新增项目',
                width: 500,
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
                    projectNo: record.get('projectNo'),
                    name: record.get('name'),
                    startDate: record.get('startDate') ? new Date(record.get('startDate')) : null,
                    endDate: record.get('endDate') ? new Date(record.get('endDate')) : null,
                    enabled: record.get('enabled'),
                    description: record.get('description')
                });
                // 负责人已离职或换过组织时不在候选里，Core 保存同样会拒绝，这里不回填
                if (employeeMap[record.get('managerUserId')]) {
                    manager.setValue(record.get('managerUserId'));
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
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/erp/projects/save',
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

        function ToggleEnabled(record) {
            Hui.util.Api.request({
                url: 'admin/erp/projects/' + record.get('id') + (record.get('enabled') ? '/disable' : '/enable'),
                method: 'POST'
            }).then(function () {
                Ext.toast(record.get('enabled') ? '已停用' : '已启用');
                ReloadGrid();
            }).catch(function (error) {
                Ext.toast(error.title || '操作失败 (' + error.status + ')');
            });
        }

        function DeleteGrid(record) {
            Ext.Msg.confirm('删除项目',
                '确定删除项目「' + Ext.String.htmlEncode(record.get('name')) + '」？被采购单据引用的项目 Core 会拒绝删除，请改用停用。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/erp/projects/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else if (target.getAttribute('data-act') === 'toggle') {
                ToggleEnabled(record);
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
                text: '新增项目',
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
            items: [S_Keyword, S_Enabled, searchBtn, resetBtn]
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

        // 负责人列要显示姓名而不是 GUID，页面一进来就取一次在职员工
        me.on('afterrender', loadManagers, me, { single: true });
    }
});
