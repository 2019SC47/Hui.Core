Ext.define('Hui.view.school.people.Teacher', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-people-teacher',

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

    // 教师档案：字段与 Core 的 SchoolTeacherDto / SaveSchoolTeacherInput 对齐。
    // schoolScoped（页级"学校"下拉作上下文）；无单条 GET，编辑用行回填。列表按工号升序。
    // DepartmentId 必填且必须属于同一学校；Core 首行就 EnsureDepartment、不单独 EnsureSchool，学校错也回院系那条。
    // 工号与在职状态走 NormalizeCode（转大写存）；性别/职称/手机/邮箱走 Optional（只 trim、不转大写、空存 null）。
    // 在职状态 Core 无取值常量（只有 DDL 默认 ACTIVE），按文本收、不臆造候选；gender 同样原样显示不翻中文。
    // 删除拦六张表引用（班导师/教学班/课次/监考/请假审批/账号绑定）。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            deptMap = {},
            deptRows = [];

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : '<span class="hui-cell-sub">（未知学校）</span>';
        }

        function deptText(value) {
            return deptMap[value] ? Ext.String.htmlEncode(deptMap[value]) : '<span class="hui-cell-sub">（未知学院/系部）</span>';
        }

        function dashText(value) {
            return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
        }

        //#region 查询控件
        var S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 190,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学校'}]},
                value: ''
            }),
            S_Department = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学院/系部'}]},
                value: ''
            }),
            S_Status = Ext.create('Hui.component.ClearText', {
                width: 120,
                emptyText: '在职状态',
                selectOnFocus: true
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '工号 / 姓名 / 手机号',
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
                schoolId: S_School.getValue() || '',
                departmentId: S_Department.getValue() || '',
                status: (S_Status.getValue() || '').trim(),
                keyword: (S_Keyword.getValue() || '').trim(),
                enabled: S_Enabled.getValue() === undefined ? '' : S_Enabled.getValue()
            };
        }

        // 查询条的院系候选跟随学校；清空学校则回到"全部"
        function refreshQueryDepartments(schoolId) {
            var list = [{value: '', text: '全部学院/系部'}];

            Ext.each(deptRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            S_Department.getStore().loadData(list);
            if (S_Department.getValue() && !Ext.Array.contains(list.map(function (item) {
                return item.value;
            }), S_Department.getValue())) {
                S_Department.setValue('');
            }
        }

        S_School.on('select', function (combo, selected) {
            refreshQueryDepartments(selected[0].get('value'));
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
            fields: ['id', 'schoolId', 'departmentId', 'employeeNo', 'name', 'gender', 'title',
                'phone', 'email', 'status', 'enabled'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/people/teachers'),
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
                text: '学校',
                dataIndex: 'schoolId',
                width: 150,
                renderer: schoolText
            }, {
                text: '学院/系部',
                dataIndex: 'departmentId',
                width: 130,
                renderer: deptText
            }, {
                text: '工号',
                dataIndex: 'employeeNo',
                width: 90
            }, {
                text: '姓名',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 90
            }, {
                text: '性别',
                dataIndex: 'gender',
                width: 70,
                renderer: dashText
            }, {
                text: '职称',
                dataIndex: 'title',
                width: 130,
                renderer: Hui.util.GridCrud.qtipOf(dashText)
            }, {
                text: '手机号',
                dataIndex: 'phone',
                width: 110,
                renderer: dashText
            }, {
                text: '邮箱',
                dataIndex: 'email',
                width: 160,
                renderer: Hui.util.GridCrud.qtipOf(dashText)
            }, {
                text: '在职状态',
                dataIndex: 'status',
                width: 90
            }, {
                text: '启用',
                dataIndex: 'enabled',
                width: 70,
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
            S_School.setValue('');
            S_Department.setValue('');
            S_Status.reset();
            S_Keyword.reset();
            S_Enabled.reset();
            refreshQueryDepartments('');
            Search();
        }

        // 候选：学校（回显/编辑来源）+ 全校院系（院系列回显、过滤与编辑来源）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/org/departments?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                deptRows = (results[1] && results[1].items) || [];

                schoolMap = {};
                schoolCandidates = [{value: '', text: '全部学校'}];
                Ext.each(schools, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    schoolMap[item.id] = text;
                    schoolCandidates.push({value: item.id, text: text});
                });
                S_School.getStore().loadData(schoolCandidates);

                deptMap = {};
                Ext.each(deptRows, function (item) {
                    deptMap[item.id] = item.name;
                });
                refreshQueryDepartments(S_School.getValue() || '');
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，教师本身照常浏览
            });
        }

        function deptCandidatesFor(schoolId) {
            var list = [];

            Ext.each(deptRows, function (item) {
                if (item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 90,
                    msgTarget: 'under'
                },
                items: [{
                    name: 'schoolId',
                    fieldLabel: '所属学校',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择所属学校',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'departmentId',
                    fieldLabel: '所属学院/系部',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择所属学院/系部',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'employeeNo',
                    fieldLabel: '教师工号',
                    allowBlank: false,
                    maxLength: 40
                }, {
                    name: 'name',
                    fieldLabel: '姓名',
                    allowBlank: false,
                    maxLength: 100
                }, {
                    name: 'gender',
                    fieldLabel: '性别',
                    emptyText: '可空，如 MALE / FEMALE',
                    maxLength: 16
                }, {
                    name: 'title',
                    fieldLabel: '职称',
                    maxLength: 100
                }, {
                    name: 'phone',
                    fieldLabel: '手机号',
                    maxLength: 40
                }, {
                    name: 'email',
                    fieldLabel: '邮箱',
                    maxLength: 150
                }, {
                    name: 'status',
                    fieldLabel: '在职状态',
                    allowBlank: false,
                    maxLength: 20
                }, {
                    name: 'enabled',
                    fieldLabel: '启用',
                    xtype: 'checkbox',
                    boxLabel: '启用',
                    inputValue: true,
                    uncheckedValue: false
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                school = form.down('[name=schoolId]'),
                department = form.down('[name=departmentId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 院系只能选本校的，换学校就重取候选；Core 会拒绝跨校院系
            school.on('select', function (combo, selected) {
                var keep = department.getValue();

                department.getStore().loadData(deptCandidatesFor(selected[0].get('value')));
                if (keep && !department.store.findRecord('value', keep)) {
                    department.setValue(null);
                }
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑教师 · ' + record.get('employeeNo') : '新增教师',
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
                    schoolId: record.get('schoolId'),
                    employeeNo: record.get('employeeNo'),
                    name: record.get('name'),
                    gender: record.get('gender') || '',
                    title: record.get('title') || '',
                    phone: record.get('phone') || '',
                    email: record.get('email') || '',
                    status: record.get('status'),
                    enabled: record.get('enabled')
                });
                // 院系候选要先填进 store 再赋值，否则 setValues 时找不到记录会被丢掉
                department.getStore().loadData(deptCandidatesFor(record.get('schoolId')));
                department.setValue(record.get('departmentId'));
            } else {
                form.getForm().setValues({
                    schoolId: S_School.getValue() || null,
                    status: 'ACTIVE',
                    enabled: true
                });
                if (S_School.getValue()) {
                    department.getStore().loadData(deptCandidatesFor(S_School.getValue()));
                }
                if (S_Department.getValue()) {
                    department.setValue(S_Department.getValue());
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
                url: 'admin/school/people/teachers/save',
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
            Ext.Msg.confirm('删除教师',
                '确定删除教师「' + Ext.String.htmlEncode(record.get('name')) + '」？教师若已有班级、教学、审批或账号绑定记录将无法删除，可改为停用。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/people/teachers/' + record.get('id'),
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
                text: '新增教师',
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
            items: [S_School, S_Department, S_Status, S_Keyword, S_Enabled, searchBtn, resetBtn]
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
                items: [addBtn]
            }]
        }];

        me.callParent(arguments);

        me.on('afterrender', loadSources, me, { single: true });
    }
});
