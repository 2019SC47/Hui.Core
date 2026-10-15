/**
 * 员工管理：Core 的 employees 是服务端分页（pageIndex/pageSize + orgId/deptId/keyword/state），
 * 保存一次一条，员工身份必须挂在已存在的用户与同组织的部门上。
 * 页面范式照本项目 `sys/User.js`：查询条 + 表格卡 + 新增/编辑弹窗，首屏不自动加载。
 */
Ext.define('Hui.view.sys.Employee', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-employee',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.util.UserNames',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.form.field.Date',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            orgs = [],
            users = [];

        //#region 查询控件
        var S_Org = Ext.create('Ext.form.field.ComboBox', {
                width: 190,
                emptyText: '全部组织',
                editable: false,
                queryMode: 'local',
                displayField: 'name',
                valueField: 'id',
                store: { fields: ['id', 'name'] }
            }),
            // 部门候选跟组织走，未选组织时清空并禁用
            S_Dept = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                emptyText: '全部部门',
                editable: false,
                queryMode: 'local',
                displayField: 'name',
                valueField: 'id',
                disabled: true,
                store: { fields: ['id', 'name'] }
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '工号 / 姓名 / 账号 / 岗位',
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
                    data: [{ value: '', text: '全部状态' }, { value: 1, text: '在职' }, { value: 0, text: '离职' }]
                },
                value: ''
            });

        S_Org.on('select', function () {
            fillDeptCombo(S_Org.getValue(), S_Dept, null);
        });
        S_Org.on('clearvalue', function () {
            S_Dept.setValue(null);
            S_Dept.getStore().removeAll();
            S_Dept.setDisabled(true);
        });

        function GetSearch() {
            return {
                orgId: S_Org.getValue() || '',
                deptId: S_Dept.getValue() || '',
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
            fields: ['id', 'userId', 'account', 'orgId', 'orgName', 'deptId', 'deptName',
                'employeeNo', 'name', 'jobTitle', 'mobile', 'email', 'state', 'joinedAt', 'leftAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/employees'),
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
                text: '工号',
                dataIndex: 'employeeNo',
                width: 100
            }, {
                text: '姓名',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 110
            }, {
                text: '账号',
                dataIndex: 'account',
                width: 130
            }, {
                text: '组织',
                dataIndex: 'orgName',
                width: 180,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '部门',
                dataIndex: 'deptName',
                width: 130,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '岗位',
                dataIndex: 'jobTitle',
                width: 100,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                })
            }, {
                text: '手机',
                dataIndex: 'mobile',
                width: 130
            }, {
                text: '邮箱',
                dataIndex: 'email',
                renderer: Hui.util.GridCrud.qtip,
                width: 190
            }, {
                text: '状态',
                dataIndex: 'state',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 1 ? 'hui-tag-ok">在职' : 'hui-tag-off">离职') + '</span>';
                }
            }, {
                text: '入职',
                dataIndex: 'joinedAt',
                width: 110,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d') : '—';
                }
            }, {
                text: '离职',
                dataIndex: 'leftAt',
                width: 110,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d') : '—';
                }
            }, {
                text: '',
                flex: 1,
                menuDisabled: true,
                sortable: false,
                draggable: false,
                resizable: false
            }, {
                text: '操作', width: 108, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' }
        });
        //#endregion

        //#region 候选数据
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

        // Core 没有"员工可选用户"专用端点，一次拉一页用户当作候选
        function loadUsers() {
            return Hui.util.Api.request({
                url: 'admin/system/users?pageIndex=1&pageSize=1000',
                method: 'GET'
            }).then(function (result) {
                users = result.items || [];
            });
        }

        function userLabel(user) {
            var name = Hui.util.UserNames.nameOf(user);

            if (!name) {
                return user.id;
            }
            //链条退到账号时不再重复拼括号，否则出成 user005（user005）
            return name === user.account ? name : name + '（' + user.account + '）';
        }

        // 部门候选按组织拉；selectedId 用于编辑时保住原值
        function fillDeptCombo(orgId, combo, selectedId) {
            if (!orgId) {
                combo.getStore().removeAll();
                combo.setDisabled(true);
                return Ext.Promise.resolve();
            }
            combo.setDisabled(false);

            return Hui.util.Api.request({
                url: 'admin/system/departments?orgId=' + orgId,
                method: 'GET'
            }).then(function (list) {
                combo.getStore().setData(Ext.Array.map(list || [], function (dept) {
                    return { id: dept.id, name: dept.name + '（' + dept.code + '）' };
                }));
                if (selectedId) {
                    combo.setValue(selectedId);
                }
            });
        }
        //#endregion

        //#region 各种方法
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_Org.reset();
            S_Dept.reset();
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
                    labelWidth: 76,
                    msgTarget: 'under'
                },
                items: [{
                    xtype: 'combobox',
                    name: 'userId',
                    fieldLabel: '用户',
                    editable: true,
                    minChars: 1,
                    queryMode: 'local',
                    anyMatch: true,
                    forceSelection: true,
                    displayField: 'label',
                    valueField: 'id',
                    store: {
                        fields: ['id', 'label'],
                        data: Ext.Array.map(users, function (user) {
                            return { id: user.id, label: userLabel(user) };
                        })
                    },
                    value: null,
                    allowBlank: false,
                    blankText: '请选择用户',
                    disabled: isEdit
                }, {
                    name: 'employeeNo',
                    fieldLabel: '工号',
                    allowBlank: false,
                    blankText: '请输入工号',
                    selectOnFocus: true
                }, {
                    name: 'name',
                    fieldLabel: '姓名',
                    allowBlank: false,
                    blankText: '请输入姓名',
                    selectOnFocus: true
                }, {
                    xtype: 'combobox',
                    name: 'orgId',
                    fieldLabel: '组织',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'name',
                    valueField: 'id',
                    store: { fields: ['id', 'name'] },
                    allowBlank: false,
                    blankText: '请选择组织'
                }, {
                    xtype: 'combobox',
                    name: 'deptId',
                    fieldLabel: '部门',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'name',
                    valueField: 'id',
                    disabled: true,
                    store: { fields: ['id', 'name'] },
                    allowBlank: false,
                    blankText: '请选择部门'
                }, {
                    name: 'jobTitle',
                    fieldLabel: '岗位'
                }, {
                    name: 'mobile',
                    fieldLabel: '手机'
                }, {
                    name: 'email',
                    fieldLabel: '邮箱',
                    vtype: 'email'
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
                        data: [{ value: 1, text: '在职' }, { value: 0, text: '离职' }]
                    },
                    value: 1
                }, {
                    xtype: 'datefield',
                    name: 'joinedAt',
                    fieldLabel: '入职日期',
                    format: 'Y-m-d',
                    emptyText: '留空表示未登记'
                }, {
                    xtype: 'datefield',
                    name: 'leftAt',
                    fieldLabel: '离职日期',
                    format: 'Y-m-d',
                    emptyText: '在职留空'
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm(isEdit)),
                orgCombo = form.down('[name=orgId]'),
                deptCombo = form.down('[name=deptId]'),
                win;

            orgCombo.getStore().setData(Ext.Array.map(orgs, function (org) {
                return { id: org.id, name: org.name };
            }));

            orgCombo.on('select', function () {
                deptCombo.setValue(null);
                fillDeptCombo(orgCombo.getValue(), deptCombo, null);
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑员工 · ' + record.get('name') : '新增员工',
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
                    userId: record.get('userId'),
                    employeeNo: record.get('employeeNo'),
                    name: record.get('name'),
                    orgId: record.get('orgId'),
                    jobTitle: record.get('jobTitle'),
                    mobile: record.get('mobile'),
                    email: record.get('email'),
                    state: record.get('state')
                });
                // setValues 之后才能回填部门：候选要先按组织拉回来
                fillDeptCombo(record.get('orgId'), deptCombo, record.get('deptId'));
                setDates(form, record);
            }
            win.show();
        }

        // datefield 的 setValues 只认 Date，空值要显式清掉
        function setDates(form, record) {
            Ext.each(form.query('datefield'), function (field) {
                var value = record.get(field.name);

                field.setValue(value ? new Date(value) : null);
            });
        }

        function Save(win, record, button, form) {
            var basic = form.getForm(),
                values = basic.getValues();

            if (!basic.isValid()) {
                return;
            }
            values.id = record ? record.get('id') : null;
            // disabled 字段不进 getValues，编辑时的 userId 必须从记录上补回来
            if (record) {
                values.userId = record.get('userId');
            }
            // getValues() 对 datefield 返回格式化字符串，存 ISO 必须取字段本身的 Date
            Ext.each(['joinedAt', 'leftAt'], function (name) {
                var value = form.down('[name=' + name + ']').getValue();

                values[name] = value ? value.toISOString() : null;
            });
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/system/employees/save',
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
            Ext.Msg.confirm('删除员工',
                '确定删除「' + Ext.String.htmlEncode(record.get('name')) + '（' +
                Ext.String.htmlEncode(record.get('employeeNo')) + '）」的员工身份？该操作不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/system/employees/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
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
                text: '新增员工',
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
            items: [S_Org, S_Dept, S_Keyword, S_State, searchBtn, resetBtn]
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

        // 组织与用户候选是查询条和弹窗的公共依赖，页面渲染后拉一次
        me.on('afterRender', function () {
            if (!orgs.length || !users.length) {
                Promise.all([loadOrgs(), loadUsers()]).catch(function (error) {
                    Ext.toast(error.title || '基础数据加载失败 (' + error.status + ')');
                });
            }
        });
    }
});
