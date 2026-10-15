Ext.define('Hui.view.school.academic.Class', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-academic-class',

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

    // 行政班维护：字段与 Core 的 SchoolClassDto / SaveSchoolClassInput 对齐。
    // schoolScoped（页级"学校"下拉作上下文）；无单条 GET，编辑用行回填。列表按班级编码升序。
    // School 域最长的一条外键链，且级联到第四层：院系(必填、本校)→专业(必填、**必须属于所选院系**、不只是同校)→
    // 年级(必填、本校)→班主任(可空、本校)。Core 首行 EnsureDepartment、不单独 EnsureSchool，学校错也回院系那条。
    // 编码走 NormalizeCode 转大写、本校唯一；删除只拦学生引用。投影只给四个 GUID，名字全靠候选回显。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            deptMap = {},
            deptRows = [],
            majorMap = {},
            majorRows = [],
            gradeMap = {},
            gradeRows = [],
            teacherMap = {},
            teacherRows = [];

        function unknownText(label) {
            return '<span class="hui-cell-sub">（' + label + '）</span>';
        }

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : unknownText('未知学校');
        }

        function deptText(value) {
            return deptMap[value] ? Ext.String.htmlEncode(deptMap[value]) : unknownText('未知学院/系部');
        }

        function majorText(value) {
            return majorMap[value] ? Ext.String.htmlEncode(majorMap[value]) : unknownText('未知专业');
        }

        function gradeText(value) {
            return gradeMap[value] ? Ext.String.htmlEncode(gradeMap[value]) : unknownText('未知年级');
        }

        // 班主任可空：空值与"找不到"要分开显示
        function teacherText(value) {
            if (!value) {
                return unknownText('未指定班主任');
            }
            return teacherMap[value] ? Ext.String.htmlEncode(teacherMap[value]) : unknownText('未知教师');
        }

        //#region 查询控件
        var S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学校'}]},
                value: ''
            }),
            S_Department = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学院/系部'}]},
                value: ''
            }),
            S_Major = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部专业'}]},
                value: ''
            }),
            S_Grade = Ext.create('Ext.form.field.ComboBox', {
                width: 130,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部年级'}]},
                value: ''
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 170,
                emptyText: '班级编码 / 名称',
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
                majorId: S_Major.getValue() || '',
                gradeId: S_Grade.getValue() || '',
                keyword: (S_Keyword.getValue() || '').trim(),
                enabled: S_Enabled.getValue() === undefined ? '' : S_Enabled.getValue()
            };
        }

        // 候选构造：allText 非空即查询条（带"全部X"首项、未选则不过滤），为空即编辑窗（限本校/本院系）
        function deptOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(deptRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        function majorOptions(departmentId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(majorRows, function (item) {
                if (!departmentId || item.departmentId === departmentId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        function gradeOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(gradeRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.entryYear + '）'});
                }
            });
            return list;
        }

        // 编辑窗班主任可空，首项是"暂不指定"
        function teacherOptions(schoolId) {
            var list = [{value: '', text: '（暂不指定班主任）'}];

            Ext.each(teacherRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.employeeNo + '）'});
                }
            });
            return list;
        }

        function reseed(combo, list, keep) {
            combo.getStore().loadData(list);
            if (keep && !combo.store.findRecord('value', keep)) {
                combo.setValue('');
            }
        }

        // 查询条四级联动：换学校重取院系与年级，换院系重取专业
        S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            reseed(S_Department, deptOptions(schoolId, '全部学院/系部'), S_Department.getValue());
            reseed(S_Grade, gradeOptions(schoolId, '全部年级'), S_Grade.getValue());
            reseed(S_Major, majorOptions(S_Department.getValue(), '全部专业'), S_Major.getValue());
        });

        S_Department.on('select', function (combo, selected) {
            reseed(S_Major, majorOptions(selected[0].get('value'), '全部专业'), S_Major.getValue());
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
            fields: ['id', 'schoolId', 'departmentId', 'majorId', 'gradeId', 'advisorTeacherId', 'code', 'name', 'enabled'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/academic/classes'),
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
                text: '专业',
                dataIndex: 'majorId',
                width: 140,
                renderer: majorText
            }, {
                text: '年级',
                dataIndex: 'gradeId',
                width: 110,
                renderer: gradeText
            }, {
                text: '班主任',
                dataIndex: 'advisorTeacherId',
                width: 100,
                renderer: teacherText
            }, {
                text: '班级编码',
                dataIndex: 'code',
                width: 110
            }, {
                text: '班级名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 160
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
            S_Major.setValue('');
            S_Grade.setValue('');
            S_Keyword.reset();
            S_Enabled.reset();
            reseed(S_Department, deptOptions('', '全部学院/系部'), '');
            reseed(S_Major, majorOptions('', '全部专业'), '');
            reseed(S_Grade, gradeOptions('', '全部年级'), '');
            Search();
        }

        // 候选：学校 + 院系 + 专业 + 年级 + 教师（四个外键列回显与四级级联的数据源）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/org/departments?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/majors?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/grades?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/teachers?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                deptRows = (results[1] && results[1].items) || [];
                majorRows = (results[2] && results[2].items) || [];
                gradeRows = (results[3] && results[3].items) || [];
                teacherRows = (results[4] && results[4].items) || [];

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
                majorMap = {};
                Ext.each(majorRows, function (item) {
                    majorMap[item.id] = item.name;
                });
                gradeMap = {};
                Ext.each(gradeRows, function (item) {
                    gradeMap[item.id] = item.name;
                });
                teacherMap = {};
                Ext.each(teacherRows, function (item) {
                    teacherMap[item.id] = item.name;
                });

                reseed(S_Department, deptOptions(S_School.getValue() || '', '全部学院/系部'), '');
                reseed(S_Major, majorOptions(S_Department.getValue() || '', '全部专业'), '');
                reseed(S_Grade, gradeOptions(S_School.getValue() || '', '全部年级'), '');
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，行政班本身照常浏览
            });
        }

        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 100,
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
                    fieldLabel: '学院/系部',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择学院/系部',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'majorId',
                    fieldLabel: '所属专业',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择所属专业',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'gradeId',
                    fieldLabel: '所属年级',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择所属年级',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'advisorTeacherId',
                    fieldLabel: '班主任/辅导员',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'code',
                    fieldLabel: '班级编码',
                    allowBlank: false,
                    maxLength: 40
                }, {
                    name: 'name',
                    fieldLabel: '班级名称',
                    allowBlank: false,
                    maxLength: 150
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

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                school = form.down('[name=schoolId]'),
                department = form.down('[name=departmentId]'),
                major = form.down('[name=majorId]'),
                grade = form.down('[name=gradeId]'),
                teacher = form.down('[name=advisorTeacherId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 换学校要重取院系/年级/教师三张候选，并跟着院系重取专业；掉出候选的旧值清掉，避免提交被 Core 拒绝的值
            school.on('select', function (combo, selected) {
                var schoolId = selected[0].get('value');

                reseed(department, deptOptions(schoolId), department.getValue());
                reseed(grade, gradeOptions(schoolId), grade.getValue());
                reseed(teacher, teacherOptions(schoolId), teacher.getValue());
                reseed(major, majorOptions(department.getValue()), major.getValue());
            });

            // 专业必须挂在所选院系下，Core 就是这么校验的
            department.on('select', function (combo, selected) {
                reseed(major, majorOptions(selected[0].get('value')), major.getValue());
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑行政班 · ' + record.get('code') : '新增行政班',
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
                    schoolId: record.get('schoolId'),
                    code: record.get('code'),
                    name: record.get('name'),
                    enabled: record.get('enabled')
                });
                reseed(department, deptOptions(record.get('schoolId')), '');
                reseed(grade, gradeOptions(record.get('schoolId')), '');
                reseed(teacher, teacherOptions(record.get('schoolId')), '');
                reseed(major, majorOptions(record.get('departmentId')), '');
                department.setValue(record.get('departmentId'));
                major.setValue(record.get('majorId'));
                grade.setValue(record.get('gradeId'));
                teacher.setValue(record.get('advisorTeacherId') || '');
            } else {
                form.getForm().setValues({
                    schoolId: S_School.getValue() || null,
                    enabled: true
                });
                if (S_School.getValue()) {
                    reseed(department, deptOptions(S_School.getValue()), '');
                    reseed(grade, gradeOptions(S_School.getValue()), '');
                    reseed(teacher, teacherOptions(S_School.getValue()), '');
                }
                if (S_Department.getValue()) {
                    reseed(major, majorOptions(S_Department.getValue()), '');
                    department.setValue(S_Department.getValue());
                }
                if (S_Major.getValue()) {
                    major.setValue(S_Major.getValue());
                }
                if (S_Grade.getValue()) {
                    grade.setValue(S_Grade.getValue());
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
            if (!values.advisorTeacherId) {
                values.advisorTeacherId = null;
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/academic/classes/save',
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
            Ext.Msg.confirm('删除行政班',
                '确定删除行政班「' + Ext.String.htmlEncode(record.get('name')) + '」？班里已有学生将无法删除，可改为停用。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/academic/classes/' + record.get('id'),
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
                text: '新增行政班',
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
            items: [S_School, S_Department, S_Major, S_Grade, S_Keyword, S_Enabled, searchBtn, resetBtn]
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
