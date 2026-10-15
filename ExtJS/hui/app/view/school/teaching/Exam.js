Ext.define('Hui.view.school.teaching.Exam', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-teaching-exam',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 考试：契约源 SchoolTeachingOperationAdminController.exams 段 + SchoolTeachingOperationAdminService。
    // schoolScoped；无单条 GET，编辑用行回填；排序 StartTime desc；投影没有 createdAt/updatedAt。
    // SchoolExamQuery 虽继承 SchoolScopedAdminQuery，但 GetExamsAsync 只取五个条件，基类 keyword/enabled 服务端完全不用，
    // 所以这张页没有关键字框、也没有启用条件（同排课页）。
    // 控制器有 exams、exams/save、exams/score 三个写/列表端点 + GET exams/{examId}/scores（Core 22:30 恢复）：
    // **没有删除考试的端点**，也没有成绩删除端点，所以行操作只有"编辑"和"录入成绩"，录错只能按（考试+学生）覆盖。
    // scores 返回**非分页数组**：该考试教学班的 ACTIVE 在选名单按学号升序，未录分的行 score/remark 都是 null，
    // 所以录入窗一进就能回显已录分数；名单为空（该班没有在选学生）时服务端回空数组而不是报错。
    // StartTime/EndTime 是 DateTime（本校首个成对的时间入参）：Ext 直接把 Date 交出去序列化，不做时区加减。
    // ExamType/Status 源码里没有值域白名单（064 只有 DDL 默认 'DRAFT'），按文本框处理，不臆造候选。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            termMap = {},
            termRows = [],
            classMap = {},
            classRows = [],
            teacherMap = {},
            teacherRows = [],
            roomMap = {},
            roomRows = [];

        function unknownText(label) {
            return '<span class="hui-cell-sub">（' + label + '）</span>';
        }

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : unknownText('未知学校');
        }

        function termText(value) {
            return termMap[value] ? Ext.String.htmlEncode(termMap[value]) : unknownText('未知学期');
        }

        function classText(value) {
            return classMap[value] ? Ext.String.htmlEncode(classMap[value]) : unknownText('未知教学班');
        }

        function teacherText(value) {
            return value ? (teacherMap[value] ? Ext.String.htmlEncode(teacherMap[value]) : unknownText('未知教师')) : '—';
        }

        function roomText(value) {
            return value ? (roomMap[value] ? Ext.String.htmlEncode(roomMap[value]) : unknownText('未知教室')) : '—';
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(String(value)) : '—';
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function scoreText(value) {
            return Ext.util.Format.number(value, '0,0.##');
        }

        //#region 查询控件
        var S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 180,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学校'}]},
                value: ''
            }),
            S_Term = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学期'}]},
                value: ''
            }),
            S_Class = Ext.create('Ext.form.field.ComboBox', {
                width: 180,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部教学班'}]},
                value: ''
            }),
            S_ExamType = Ext.create('Ext.form.field.Text', {
                width: 140,
                emptyText: '考试类型',
                maxLength: 30
            }),
            S_Status = Ext.create('Ext.form.field.Text', {
                width: 140,
                emptyText: '考试状态',
                maxLength: 20
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                termId: S_Term.getValue() || '',
                teachingClassId: S_Class.getValue() || '',
                // 服务端是 Trim().ToUpper() 后等值比较，不是模糊匹配
                examType: Ext.String.trim(S_ExamType.getValue() || ''),
                status: Ext.String.trim(S_Status.getValue() || '')
            };
        }
        //#endregion

        //#region 候选构造
        function termOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(termRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.academicYear + ' 第' + item.semester + '学期'});
                }
            });
            return list;
        }

        function classOptions(schoolId, termId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(classRows, function (item) {
                if ((!schoolId || item.schoolId === schoolId) && (!termId || item.termId === termId)) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        // 教室与监考教师服务端都只判"属于本校"，不查 Enabled，所以候选不过滤启用
        function teacherOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(teacherRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.employeeNo + '）'});
                }
            });
            return list;
        }

        function roomOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(roomRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.buildingName + ' ' + item.roomNo + '）'});
                }
            });
            return list;
        }

        // 行上已引用的教室/教师可能已停用甚至已删除，候选被过滤时不能把旧引用抹掉，否则保存时才撞到外键 403
        function optionsWithKept(list, keepId, label) {
            if (keepId && !Ext.Array.findBy(list, function (item) {
                    return item.value === keepId;
                })) {
                list.push({value: keepId, text: label});
            }
            return list;
        }

        function reseed(combo, list, keep) {
            combo.getStore().loadData(list);
            if (keep && !combo.store.findRecord('value', keep)) {
                combo.setValue('');
            }
        }

        S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            reseed(S_Term, termOptions(schoolId, '全部学期'), S_Term.getValue());
            reseed(S_Class, classOptions(schoolId, S_Term.getValue(), '全部教学班'), S_Class.getValue());
        });

        S_Term.on('select', function (combo, selected) {
            reseed(S_Class, classOptions(S_School.getValue(), selected[0].get('value'), '全部教学班'), S_Class.getValue());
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
            fields: ['id', 'schoolId', 'termId', 'teachingClassId', 'name', 'examType', 'startTime', 'endTime',
                'classroomId', 'invigilatorTeacherId', 'maxScore', 'status'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/teaching-operation/exams'),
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
                text: '学期',
                dataIndex: 'termId',
                width: 130,
                renderer: termText
            }, {
                text: '教学班',
                dataIndex: 'teachingClassId',
                width: 150,
                renderer: classText
            }, {
                text: '考试名称',
                dataIndex: 'name',
                width: 170,
                renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {
                text: '类型',
                dataIndex: 'examType',
                width: 100,
                renderer: textOrDash
            }, {
                text: '开始时间',
                dataIndex: 'startTime',
                width: 130,
                renderer: timeText
            }, {
                text: '结束时间',
                dataIndex: 'endTime',
                width: 130,
                renderer: timeText
            }, {
                text: '教室',
                dataIndex: 'classroomId',
                width: 150,
                renderer: roomText
            }, {
                text: '监考教师',
                dataIndex: 'invigilatorTeacherId',
                width: 130,
                renderer: teacherText
            }, {
                text: '满分',
                dataIndex: 'maxScore',
                width: 70,
                align: 'right',
                renderer: scoreText
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 100,
                renderer: textOrDash
            }, {
                // 服务端没有删除考试的端点，所以这里不出删除
                text: '操作', width: 120, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="score">成绩</a>';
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
            S_ExamType.setValue('');
            S_Status.setValue('');
            reseed(S_Term, termOptions('', '全部学期'), '');
            reseed(S_Class, classOptions('', '', '全部教学班'), '');
            // 依赖候选重取后显式清值，避免留下看不见但仍参与过滤的旧值
            S_Term.setValue('');
            S_Class.setValue('');
            Search();
        }

        // 候选：学校 + 学期 + 教学班 + 教师 + 教室。成绩窗的名单不再本地拼，改由 exams/{id}/scores 给
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/terms?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/classes?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/teachers?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/classrooms?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                termRows = (results[1] && results[1].items) || [];
                classRows = (results[2] && results[2].items) || [];
                teacherRows = (results[3] && results[3].items) || [];
                roomRows = (results[4] && results[4].items) || [];

                schoolMap = {};
                schoolCandidates = [{value: '', text: '全部学校'}];
                Ext.each(schools, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    schoolMap[item.id] = text;
                    schoolCandidates.push({value: item.id, text: text});
                });
                S_School.getStore().loadData(schoolCandidates);

                termMap = {};
                Ext.each(termRows, function (item) {
                    termMap[item.id] = item.academicYear + ' 第' + item.semester + '学期';
                });
                classMap = {};
                Ext.each(classRows, function (item) {
                    classMap[item.id] = item.name;
                });
                teacherMap = {};
                Ext.each(teacherRows, function (item) {
                    teacherMap[item.id] = item.name + '（' + item.employeeNo + '）';
                });
                roomMap = {};
                Ext.each(roomRows, function (item) {
                    roomMap[item.id] = item.name + '（' + item.buildingName + ' ' + item.roomNo + '）';
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，考试照常浏览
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
                    name: 'termId',
                    fieldLabel: '学期',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择学期（限本校）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'teachingClassId',
                    fieldLabel: '教学班',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择教学班（限本校本学期）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'name',
                    fieldLabel: '考试名称',
                    maxLength: 150,
                    allowBlank: false,
                    blankText: '考试名称必填'
                }, {
                    name: 'examType',
                    fieldLabel: '考试类型',
                    maxLength: 30,
                    allowBlank: false,
                    blankText: '考试类型必填',
                    emptyText: '如 MIDTERM（期中）、FINAL（期末）'
                }, {
                    // timefield 的下拉 store 由 increment 生成，值不在 store 里时 ComboBox 只填 hidden、
                    // 显示区留空（Ext 7 ComboBox.js:2329），所以按分钟建 store，不让回显静默丢掉
                    xtype: 'container',
                    anchor: '100%',
                    layout: {type: 'hbox', align: 'start'},
                    items: [{
                        name: 'startDate',
                        fieldLabel: '开始日期',
                        xtype: 'datefield',
                        width: 260,
                        labelWidth: 100,
                        format: 'Y-m-d',
                        allowBlank: false,
                        blankText: '开始日期必填',
                        msgTarget: 'under'
                    }, {
                        name: 'startTime',
                        fieldLabel: '时间',
                        xtype: 'timefield',
                        width: 160,
                        labelWidth: 40,
                        format: 'H:i',
                        increment: 1,
                        allowBlank: false,
                        blankText: '必填',
                        msgTarget: 'under'
                    }]
                }, {
                    xtype: 'container',
                    anchor: '100%',
                    layout: {type: 'hbox', align: 'start'},
                    items: [{
                        name: 'endDate',
                        fieldLabel: '结束日期',
                        xtype: 'datefield',
                        width: 260,
                        labelWidth: 100,
                        format: 'Y-m-d',
                        allowBlank: false,
                        blankText: '结束日期必填',
                        msgTarget: 'under'
                    }, {
                        name: 'endTime',
                        fieldLabel: '时间',
                        xtype: 'timefield',
                        width: 160,
                        labelWidth: 40,
                        format: 'H:i',
                        increment: 1,
                        allowBlank: false,
                        blankText: '必填',
                        msgTarget: 'under'
                    }]
                }, {
                    name: 'classroomId',
                    fieldLabel: '考试教室',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    emptyText: '（不指定教室）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'invigilatorTeacherId',
                    fieldLabel: '监考教师',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    emptyText: '（不指定监考教师）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'maxScore',
                    fieldLabel: '满分',
                    xtype: 'numberfield',
                    minValue: 1,
                    maxValue: 1000,
                    decimalPrecision: 2,
                    allowBlank: false,
                    blankText: '满分为 1-1000',
                    value: 100
                }, {
                    name: 'status',
                    fieldLabel: '考试状态',
                    maxLength: 20,
                    allowBlank: false,
                    blankText: '考试状态必填',
                    emptyText: '如 DRAFT（草稿）、PUBLISHED（已发布）',
                    value: 'DRAFT'
                }]
            };
        }

        // DateTime 成对入参：日期与时间各一个控件，保存时拼成当天该时刻的本地时间
        function combineDateTime(dateValue, timeValue) {
            return new Date(dateValue.getFullYear(), dateValue.getMonth(), dateValue.getDate(),
                timeValue ? timeValue.getHours() : 0, timeValue ? timeValue.getMinutes() : 0);
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                school = form.down('[name=schoolId]'),
                term = form.down('[name=termId]'),
                teachingClass = form.down('[name=teachingClassId]'),
                room = form.down('[name=classroomId]'),
                teacher = form.down('[name=invigilatorTeacherId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 教学班跟学校+学期；教室与监考教师只跟学校
            school.on('select', function (combo, selected) {
                var schoolId = selected[0].get('value');

                reseed(term, termOptions(schoolId, ''), term.getValue());
                reseed(teachingClass, classOptions(schoolId, term.getValue(), ''), teachingClass.getValue());
                reseed(room, roomOptions(schoolId, '（不指定教室）'), room.getValue());
                reseed(teacher, teacherOptions(schoolId, '（不指定监考教师）'), teacher.getValue());
            });

            term.on('select', function (combo, selected) {
                reseed(teachingClass, classOptions(school.getValue(), selected[0].get('value'), ''),
                    teachingClass.getValue());
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑考试 · ' + String(record.get('name')) : '新增考试',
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
                var startTime = new Date(record.get('startTime')),
                    endTime = new Date(record.get('endTime'));

                form.getForm().setValues({
                    schoolId: record.get('schoolId'),
                    name: record.get('name'),
                    examType: record.get('examType'),
                    startDate: isNaN(startTime.getTime()) ? null : startTime,
                    startTime: isNaN(startTime.getTime()) ? null : startTime,
                    endDate: isNaN(endTime.getTime()) ? null : endTime,
                    endTime: isNaN(endTime.getTime()) ? null : endTime,
                    maxScore: record.get('maxScore'),
                    status: record.get('status')
                });
                reseed(term, termOptions(record.get('schoolId'), ''), '');
                term.setValue(record.get('termId'));
                reseed(teachingClass, classOptions(record.get('schoolId'), record.get('termId'), ''), '');
                teachingClass.setValue(record.get('teachingClassId'));
                reseed(room, optionsWithKept(roomOptions(record.get('schoolId'), '（不指定教室）'),
                    record.get('classroomId'), '原教室（已不在候选中，改选或留空都会覆盖）'), '');
                room.setValue(record.get('classroomId') || null);
                reseed(teacher, optionsWithKept(teacherOptions(record.get('schoolId'), '（不指定监考教师）'),
                    record.get('invigilatorTeacherId'), '原监考教师（已不在候选中，改选或留空都会覆盖）'), '');
                teacher.setValue(record.get('invigilatorTeacherId') || null);
            } else {
                var presetSchoolId = S_School.getValue() || '';

                if (presetSchoolId) {
                    form.getForm().setValues({schoolId: presetSchoolId});
                    reseed(term, termOptions(presetSchoolId, ''), '');
                    reseed(teachingClass, classOptions(presetSchoolId, S_Term.getValue(), ''), '');
                    reseed(room, roomOptions(presetSchoolId, '（不指定教室）'), '');
                    reseed(teacher, teacherOptions(presetSchoolId, '（不指定监考教师）'), '');
                    // 查询条已选中的两项带进新增窗，省去重选
                    term.setValue(S_Term.getValue() || null);
                    teachingClass.setValue(S_Class.getValue() || null);
                }
            }
            win.show();
        }

        function Save(win, record, button, form) {
            var basic = form.getForm(),
                values, startTime, endTime;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            startTime = combineDateTime(values.startDate, values.startTime);
            endTime = combineDateTime(values.endDate, values.endTime);

            if (endTime.getTime() <= startTime.getTime()) {
                Ext.toast('考试结束时间必须晚于开始时间。');
                return;
            }

            values.id = record ? record.get('id') : null;
            values.startTime = startTime;
            values.endTime = endTime;
            delete values.startDate;
            delete values.endDate;
            // 可空 Guid 不能交空串（ASP.NET 绑 Guid? 时空串是模型错误），留空一律转 null
            values.classroomId = values.classroomId || null;
            values.invigilatorTeacherId = values.invigilatorTeacherId || null;

            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/teaching-operation/exams/save',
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

        // 成绩录入：进窗就用 GET exams/{examId}/scores 取服务端名单（该教学班 ACTIVE 在选、学号升序）与已录分数，
        // 未录过的学生分数与备注留空；换学生必须清掉上一个的回填值，否则会拿着甲的分数存给乙。
        function openScoreDialog(record) {
            var scoreRows = {},
                display = Ext.String.htmlEncode(record.get('name')) + ' · 满分 ' +
                    Ext.util.Format.number(record.get('maxScore'), '0,0.##') + ' · ' +
                    Ext.String.htmlEncode(classMap[record.get('teachingClassId')] || '未知教学班'),
                form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {
                        anchor: '100%',
                        labelWidth: 100,
                        msgTarget: 'under'
                    },
                    items: [{
                        xtype: 'displayfield',
                        fieldLabel: '考试',
                        value: display
                    }, {
                        name: 'studentId',
                        fieldLabel: '学生',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择在选学生',
                        store: {fields: ['value', 'text'], data: []}
                    }, {
                        name: 'score',
                        fieldLabel: '分数',
                        xtype: 'numberfield',
                        minValue: 0,
                        maxValue: Number(record.get('maxScore')),
                        decimalPrecision: 2,
                        allowBlank: false,
                        blankText: '分数为 0-' + record.get('maxScore')
                    }, {
                        name: 'remark',
                        fieldLabel: '备注',
                        xtype: 'textfield',
                        maxLength: 300,
                        emptyText: '可空，仅去首尾空格'
                    }, {
                        xtype: 'displayfield',
                        itemId: 'rosterNote',
                        hideLabel: true,
                        value: '正在读取该考试的在选名单...'
                    }]
                }),
                student = form.down('[name=studentId]'),
                score = form.down('[name=score]'),
                remark = form.down('[name=remark]'),
                win;

            student.on('select', function (combo, selected) {
                var row = scoreRows[selected[0].get('value')];

                score.setValue(row && row.score !== null && row.score !== undefined ? row.score : null);
                remark.setValue(row && row.remark ? row.remark : '');
            });

            win = Ext.create('Ext.window.Window', {
                title: '录入考试成绩',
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
                    itemId: 'saveScore',
                    text: '保存成绩',
                    disabled: true,
                    handler: function (button) {
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        values.examId = record.get('id');
                        button.setDisabled(true).setText('保存中...');

                        Hui.util.Api.request({
                            url: 'admin/school/teaching-operation/exams/score',
                            method: 'POST',
                            data: values
                        }).then(function () {
                            Ext.toast('成绩已保存');
                            win.close();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('保存成绩');
                            Ext.toast(error.title || '保存失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
            win.setLoading(true);

            Hui.util.Api.request({url: 'admin/school/teaching-operation/exams/' + record.get('id') + '/scores'})
                .then(function (rows) {
                    var list = rows || [],
                        recorded = 0;

                    Ext.each(list, function (item) {
                        scoreRows[item.studentId] = item;
                        if (item.score !== null && item.score !== undefined) {
                            recorded++;
                        }
                    });
                    student.getStore().loadData(Ext.Array.map(list, function (item) {
                        return {value: item.studentId, text: item.studentName + '（' + item.studentNo + '）'};
                    }));
                    form.down('#rosterNote').setValue(list.length === 0
                        ? '该考试的教学班没有在读学生，没有可录入的对象。'
                        : '名单 ' + list.length + ' 人（该班在读学生，按学号排序），已录 ' + recorded +
                            ' 人；未录的分数留空，保存按「考试 + 学生」整条覆盖。');
                    win.down('#saveScore').setDisabled(list.length === 0);
                    win.setLoading(false);
                }, function (error) {
                    win.setLoading(false);
                    Ext.toast(error.title || '在选名单加载失败 (' + error.status + ')');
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
                openScoreDialog(record);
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
                text: '新增考试',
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
            items: [S_School, S_Term, S_Class, S_ExamType, S_Status, searchBtn, resetBtn]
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
