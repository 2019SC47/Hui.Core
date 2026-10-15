Ext.define('Hui.view.school.people.Student', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-people-student',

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

    // 学生档案：字段与 Core 的 SchoolStudentDto / SaveSchoolStudentInput 对齐。
    // schoolScoped；无单条 GET，编辑用行回填；列表按学号升序。五个外键且级联到第五层：
    // 院系→专业随院系→年级随学校→**班级须同时匹配院系+专业+年级**（Core 比行政班页自身校验更严）。
    // 🔴 编辑锁定：服务端禁止改动 学校/院系/专业/年级/班级/学籍状态 六项（要改走学籍异动接口），
    //     所以编辑窗这六项禁用，且保存时一律回传原行值，不依赖禁用字段是否随表单提交。
    // 新建时学籍状态强制 ACTIVE；学号转大写、本校唯一；入学/毕业日期是可空 DateOnly（yyyy-MM-dd，列上按字符串原样显示，
    // 转 Date 再打印会因时区把日期挪一天）。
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
            classMap = {},
            classRows = [];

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

        function classText(value) {
            return classMap[value] ? Ext.String.htmlEncode(classMap[value]) : unknownText('未知行政班');
        }

        function dashText(value) {
            return value ? Ext.String.htmlEncode(value) : unknownText('未填写');
        }

        //#region 查询控件
        var S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学校'}]},
                value: ''
            }),
            S_Department = Ext.create('Ext.form.field.ComboBox', {
                width: 130,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学院/系部'}]},
                value: ''
            }),
            S_Major = Ext.create('Ext.form.field.ComboBox', {
                width: 130,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部专业'}]},
                value: ''
            }),
            S_Grade = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部年级'}]},
                value: ''
            }),
            S_Class = Ext.create('Ext.form.field.ComboBox', {
                width: 130,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部班级'}]},
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                // Core 025500 §二：StudentStatus 是业务状态不是自由文本，流程只用这三值，改状态只能走学籍异动
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部学籍状态'}, {value: 'ACTIVE', text: '在读'},
                        {value: 'SUSPENDED', text: '休学'}, {value: 'WITHDRAWN', text: '退学'}]
                },
                value: ''
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 150,
                emptyText: '学号 / 姓名',
                selectOnFocus: true
            }),
            S_Enabled = Ext.create('Ext.form.field.ComboBox', {
                width: 90,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部'}, {value: 'true', text: '启用'}, {value: 'false', text: '停用'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                departmentId: S_Department.getValue() || '',
                majorId: S_Major.getValue() || '',
                gradeId: S_Grade.getValue() || '',
                classId: S_Class.getValue() || '',
                status: S_Status.getValue() || '',
                keyword: (S_Keyword.getValue() || '').trim(),
                enabled: S_Enabled.getValue() === undefined ? '' : S_Enabled.getValue()
            };
        }

        // 候选构造：allText 非空即查询条（带"全部X"、未选不过滤），为空即编辑窗（限本校/本院系）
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

        // 班级必须同时落在院系+专业+年级上，所以过滤条件四个一起给
        function classOptions(scope, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(classRows, function (item) {
                if ((!scope.schoolId || item.schoolId === scope.schoolId) &&
                    (!scope.departmentId || item.departmentId === scope.departmentId) &&
                    (!scope.majorId || item.majorId === scope.majorId) &&
                    (!scope.gradeId || item.gradeId === scope.gradeId)) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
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

        // 查询条五级联动：学校动院系/年级/专业/班级，院系动专业/班级，专业与年级各自动班级
        function refreshQueryScoped() {
            var scope = {
                schoolId: S_School.getValue() || '',
                departmentId: S_Department.getValue() || '',
                majorId: S_Major.getValue() || '',
                gradeId: S_Grade.getValue() || ''
            };

            reseed(S_Class, classOptions(scope, '全部班级'), S_Class.getValue());
        }

        S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            reseed(S_Department, deptOptions(schoolId, '全部学院/系部'), S_Department.getValue());
            reseed(S_Grade, gradeOptions(schoolId, '全部年级'), S_Grade.getValue());
            reseed(S_Major, majorOptions(S_Department.getValue(), '全部专业'), S_Major.getValue());
            refreshQueryScoped();
        });

        S_Department.on('select', function (combo, selected) {
            reseed(S_Major, majorOptions(selected[0].get('value'), '全部专业'), S_Major.getValue());
            refreshQueryScoped();
        });

        S_Major.on('select', refreshQueryScoped);
        S_Grade.on('select', refreshQueryScoped);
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
            fields: ['id', 'schoolId', 'departmentId', 'majorId', 'gradeId', 'classId', 'studentNo', 'name',
                'gender', 'enrollmentYear', 'enrollmentDate', 'graduationDate', 'status', 'enabled'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/people/students'),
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
                width: 140,
                renderer: schoolText
            }, {
                text: '学院/系部',
                dataIndex: 'departmentId',
                width: 120,
                renderer: deptText
            }, {
                text: '专业',
                dataIndex: 'majorId',
                width: 130,
                renderer: majorText
            }, {
                text: '年级',
                dataIndex: 'gradeId',
                width: 100,
                renderer: gradeText
            }, {
                text: '行政班',
                dataIndex: 'classId',
                width: 130,
                renderer: classText
            }, {
                text: '学号',
                dataIndex: 'studentNo',
                width: 100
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
                text: '入学年份',
                dataIndex: 'enrollmentYear',
                width: 80,
                align: 'center'
            }, {
                // DateOnly 直接显字符串，转成 Date 再打印会按时区挪一天
                text: '入学日期',
                dataIndex: 'enrollmentDate',
                width: 95,
                renderer: dashText
            }, {
                text: '毕业日期',
                dataIndex: 'graduationDate',
                width: 95,
                renderer: dashText
            }, {
                text: '学籍状态',
                dataIndex: 'status',
                width: 90,
                renderer: function (value) {
                    // Core 025500 §二把 StudentStatus 定为业务状态（不是自由文本），列上给中文；库里若还有别的值原样显示
                    var labels = {ACTIVE: '在读', SUSPENDED: '休学', WITHDRAWN: '退学'};

                    return Ext.String.htmlEncode(labels[value] || value || '—');
                }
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
            S_Major.setValue('');
            S_Grade.setValue('');
            S_Class.setValue('');
            S_Status.reset();
            S_Keyword.reset();
            S_Enabled.reset();
            reseed(S_Department, deptOptions('', '全部学院/系部'), '');
            reseed(S_Major, majorOptions('', '全部专业'), '');
            reseed(S_Grade, gradeOptions('', '全部年级'), '');
            reseed(S_Class, classOptions({}, '全部班级'), '');
            Search();
        }

        // 候选：学校 + 院系 + 专业 + 年级 + 行政班（五个外键列回显与五级级联的数据源）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/org/departments?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/majors?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/grades?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/classes?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                deptRows = (results[1] && results[1].items) || [];
                majorRows = (results[2] && results[2].items) || [];
                gradeRows = (results[3] && results[3].items) || [];
                classRows = (results[4] && results[4].items) || [];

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
                classMap = {};
                Ext.each(classRows, function (item) {
                    classMap[item.id] = item.name;
                });

                reseed(S_Department, deptOptions(S_School.getValue() || '', '全部学院/系部'), '');
                reseed(S_Major, majorOptions(S_Department.getValue() || '', '全部专业'), '');
                reseed(S_Grade, gradeOptions(S_School.getValue() || '', '全部年级'), '');
                reseed(S_Class, classOptions({schoolId: S_School.getValue() || ''}, '全部班级'), '');
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，学生本身照常浏览
            });
        }

        function buildForm(isEdit) {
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
                    disabled: isEdit,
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
                    disabled: isEdit,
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
                    disabled: isEdit,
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
                    disabled: isEdit,
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'classId',
                    fieldLabel: '行政班',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择行政班',
                    disabled: isEdit,
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'studentNo',
                    fieldLabel: '学号',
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
                    name: 'enrollmentYear',
                    fieldLabel: '入学年份',
                    xtype: 'numberfield',
                    minValue: 1900,
                    maxValue: 3000,
                    decimalPrecision: 0,
                    allowBlank: false,
                    blankText: '入学年份为 1900-3000 的整数'
                }, {
                    name: 'enrollmentDate',
                    fieldLabel: '入学日期',
                    xtype: 'datefield',
                    format: 'Y-m-d',
                    submitFormat: 'Y-m-d'
                }, {
                    name: 'graduationDate',
                    fieldLabel: '毕业日期',
                    xtype: 'datefield',
                    format: 'Y-m-d',
                    submitFormat: 'Y-m-d'
                }, {
                    name: 'status',
                    fieldLabel: '学籍状态',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择学籍状态',
                    disabled: isEdit,
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: 'ACTIVE', text: '在读'}, {value: 'SUSPENDED', text: '休学'},
                            {value: 'WITHDRAWN', text: '退学'}]
                    }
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
                form = Ext.create(buildForm(isEdit)),
                school = form.down('[name=schoolId]'),
                department = form.down('[name=departmentId]'),
                major = form.down('[name=majorId]'),
                grade = form.down('[name=gradeId]'),
                clazz = form.down('[name=classId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 四级归属都要跟着改，掉出候选的旧值清掉，否则提交必被服务端外键校验拒掉
            school.on('select', function (combo, selected) {
                var schoolId = selected[0].get('value');

                reseed(department, deptOptions(schoolId), department.getValue());
                reseed(grade, gradeOptions(schoolId), grade.getValue());
                reseed(major, majorOptions(department.getValue()), major.getValue());
                reseed(clazz, classOptions({schoolId: schoolId, departmentId: department.getValue(),
                    majorId: major.getValue(), gradeId: grade.getValue()}), clazz.getValue());
            });

            department.on('select', function (combo, selected) {
                reseed(major, majorOptions(selected[0].get('value')), major.getValue());
                reseed(clazz, classOptions({schoolId: school.getValue(), departmentId: selected[0].get('value'),
                    majorId: major.getValue(), gradeId: grade.getValue()}), clazz.getValue());
            });

            major.on('select', function () {
                reseed(clazz, classOptions({schoolId: school.getValue(), departmentId: department.getValue(),
                    majorId: major.getValue(), gradeId: grade.getValue()}), clazz.getValue());
            });

            grade.on('select', function () {
                reseed(clazz, classOptions({schoolId: school.getValue(), departmentId: department.getValue(),
                    majorId: major.getValue(), gradeId: grade.getValue()}), clazz.getValue());
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑学生 · ' + record.get('studentNo') : '新增学生',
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
                        Save(win, record, button, form);
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    schoolId: record.get('schoolId'),
                    departmentId: record.get('departmentId'),
                    majorId: record.get('majorId'),
                    gradeId: record.get('gradeId'),
                    classId: record.get('classId'),
                    studentNo: record.get('studentNo'),
                    name: record.get('name'),
                    gender: record.get('gender') || '',
                    enrollmentYear: record.get('enrollmentYear'),
                    enrollmentDate: record.get('enrollmentDate') || null,
                    graduationDate: record.get('graduationDate') || null,
                    status: record.get('status'),
                    enabled: record.get('enabled')
                });
                // 禁用字段的候选也要填好，否则只显示空框看不出归属
                reseed(department, deptOptions(record.get('schoolId')), '');
                reseed(grade, gradeOptions(record.get('schoolId')), '');
                reseed(clazz, classOptions({schoolId: record.get('schoolId')}), '');
                reseed(major, majorOptions(record.get('departmentId')), '');
                department.setValue(record.get('departmentId'));
                major.setValue(record.get('majorId'));
                grade.setValue(record.get('gradeId'));
                clazz.setValue(record.get('classId'));
            } else {
                var presetSchoolId = S_School.getValue() || '';

                form.getForm().setValues({
                    schoolId: presetSchoolId || null,
                    status: 'ACTIVE',
                    enabled: true
                });
                reseed(department, deptOptions(presetSchoolId), '');
                reseed(grade, gradeOptions(presetSchoolId), '');
                reseed(major, majorOptions(S_Department.getValue() || '', ''), '');
                reseed(clazz, classOptions({
                    schoolId: presetSchoolId,
                    departmentId: S_Department.getValue() || '',
                    majorId: S_Major.getValue() || '',
                    gradeId: S_Grade.getValue() || ''
                }), '');
                // 查询条已选中的归属带进新增窗，省去重选
                department.setValue(S_Department.getValue() || null);
                major.setValue(S_Major.getValue() || null);
                grade.setValue(S_Grade.getValue() || null);
                clazz.setValue(S_Class.getValue() || null);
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
            // getValues 返回 submitValue 字符串；DateOnly 必须从 datefield 取 Date 再格式化。
            var enrollmentDate = basic.findField('enrollmentDate').getValue(),
                graduationDate = basic.findField('graduationDate').getValue();
            values.enrollmentDate = enrollmentDate ? Ext.Date.format(enrollmentDate, 'Y-m-d') : null;
            values.graduationDate = graduationDate ? Ext.Date.format(graduationDate, 'Y-m-d') : null;
            // 六个锁定字段一律回传原行值：禁用字段会不会随 getValues 出来不该由页面赌
            if (record) {
                values.schoolId = record.get('schoolId');
                values.departmentId = record.get('departmentId');
                values.majorId = record.get('majorId');
                values.gradeId = record.get('gradeId');
                values.classId = record.get('classId');
                values.status = record.get('status');
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/people/students/save',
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
            Ext.Msg.confirm('删除学生',
                '确定删除学生「' + Ext.String.htmlEncode(record.get('name')) + '（' + Ext.String.htmlEncode(record.get('studentNo')) + '）」？' +
                '学生若已有奖惩、资助、学籍、选课、考勤、请假、成绩、宿舍或账号绑定记录将无法删除，可改为停用。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/people/students/' + record.get('id'),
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
                text: '新增学生',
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
            items: [S_School, S_Department, S_Major, S_Grade, S_Class, S_Status, S_Keyword, S_Enabled, searchBtn, resetBtn]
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
                items: [addBtn, {
                    xtype: 'tbspacer',
                    width: 8
                }, {
                    xtype: 'label',
                    cls: 'hui-cell-sub',
                    text: '学籍状态与行政班变更请走「学籍异动」，本页编辑时这六项不可改。'
                }]
            }]
        }];

        me.callParent(arguments);

        me.on('afterrender', loadSources, me, { single: true });
    }
});
