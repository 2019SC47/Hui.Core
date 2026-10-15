Ext.define('Hui.view.school.teaching.Grade', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-teaching-grade',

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

    // 成绩接口包含查询、保存、提交、发布、更正、构成读取与变更历史等能力。
    // 成绩定位键是教学班 + 学生；已有成绩编辑时锁定这两项，避免误产生新记录。
    // 构成未配置时服务端返回实际使用的默认 30/20/50；变更历史按成绩记录分页读取。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            termMap = {},
            termRows = [],
            classMap = {},
            classRows = [],
            teacherRows = [],
            studentRows = [],
            studentMap = {},
            enrollmentRows = [],
            statusOptions = [{value: '', text: '全部状态'}, {value: 'DRAFT', text: '草稿 DRAFT'},
                {value: 'SUBMITTED', text: '已提交 SUBMITTED'}, {value: 'PUBLISHED', text: '已发布 PUBLISHED'}],
            statusMap = {DRAFT: '草稿', SUBMITTED: '已提交', PUBLISHED: '已发布'};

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

        function studentText(value) {
            return studentMap[value] ? Ext.String.htmlEncode(studentMap[value]) : unknownText('未知学生');
        }

        function statusText(value) {
            return statusMap[value] ? Ext.String.htmlEncode(statusMap[value]) +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>'
                : Ext.String.htmlEncode(String(value));
        }

        function scoreText(value) {
            return Ext.util.Format.number(value, '0,0.00');
        }

        // gradePoint 可空：null 显示破折号，0 要显示 0.00
        function pointText(value) {
            return value === null || value === undefined || value === '' ? '—' : Ext.util.Format.number(value, '0,0.00');
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        // 变更日志里的教师名与原因都是服务端下发的自由文本，空白一律显破折号。
        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(String(value)) : '—';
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
                width: 160,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学期'}]},
                value: ''
            }),
            S_Class = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学校'}]},
                value: ''
            }),
            S_Student = Ext.create('Ext.form.field.ComboBox', {
                width: 180,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学生'}]},
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 160,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: statusOptions},
                value: ''
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                termId: S_Term.getValue() || '',
                teachingClassId: S_Class.getValue() || '',
                studentId: S_Student.getValue() || '',
                status: S_Status.getValue() || ''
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

        function studentOptions(allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(studentRows, function (item) {
                list.push({value: item.id, text: item.name + '（' + item.studentNo + '）'});
            });
            return list;
        }


        // 成绩行的"在选名单"来自选课表：grades/save 只认该班 ACTIVE，服务端不看学生启用，也不看班启用
        function rosterOptions(teachingClassId) {
            var list = [];

            Ext.each(enrollmentRows, function (item) {
                if (item.teachingClassId === teachingClassId && item.status === 'ACTIVE') {
                    list.push({value: item.studentId,
                        text: studentMap[item.studentId] || '未知学生（' + item.studentId + '）'});
                }
            });
            return list;
        }

        // 更正教师服务端只校验存在且属于该行学校，不查启用，所以候选不过滤 Enabled。
        function teacherOptions(schoolId) {
            var list = [];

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
            fields: ['id', 'schoolId', 'termId', 'teachingClassId', 'studentId', 'usualScore', 'midtermScore',
                'finalScore', 'totalScore', 'gradePoint', 'status', 'submittedAt', 'publishedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/teaching-operation/grades'),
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


        // DRAFT 才允许直接改；SUBMITTED 与 PUBLISHED 都被 grades/save 拒，后者另走 correct。
        // 状态是源码里写死的三值，映射外的存量脏值不给动作，也不硬套"已提交不可改"的文案
        function actionText(value, meta, record) {
            var status = record.get('status');

            if (status === 'DRAFT') {
                return '<a class="hui-link" data-act="edit">编辑</a>';
            }
            if (status === 'PUBLISHED') {
                return '<a class="hui-link" data-act="correct">更正</a><span class="hui-col-sep">|</span>' +
                    '<a class="hui-link" data-act="changes">变更历史</a>';
            }
            if (status === 'SUBMITTED') {
                return '<span class="hui-cell-sub">已提交不可改</span>';
            }
            return '—';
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
                text: '学生',
                dataIndex: 'studentId',
                width: 150,
                renderer: studentText
            }, {
                text: '平时',
                dataIndex: 'usualScore',
                width: 70,
                align: 'right',
                renderer: scoreText
            }, {
                text: '期中',
                dataIndex: 'midtermScore',
                width: 70,
                align: 'right',
                renderer: scoreText
            }, {
                text: '期末',
                dataIndex: 'finalScore',
                width: 70,
                align: 'right',
                renderer: scoreText
            }, {
                text: '总分',
                dataIndex: 'totalScore',
                width: 70,
                align: 'right',
                renderer: scoreText
            }, {
                text: '绩点',
                dataIndex: 'gradePoint',
                width: 70,
                align: 'right',
                renderer: pointText
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 130,
                renderer: statusText
            }, {
                text: '提交时间',
                dataIndex: 'submittedAt',
                width: 125,
                renderer: timeText
            }, {
                text: '发布时间',
                dataIndex: 'publishedAt',
                width: 125,
                renderer: timeText
            }, {
                text: '操作', width: 130, menuDisabled: true,
                renderer: actionText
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
            S_Status.setValue('');
            reseed(S_Term, termOptions('', '全部学期'), '');
            reseed(S_Class, classOptions('', '', '全部教学班'), '');
            // 依赖候选重取后显式清值，避免留下看不见但仍参与过滤的旧值
            S_Term.setValue('');
            S_Class.setValue('');
            S_Student.setValue('');
            Search();
        }


        // 候选：学校 + 学期 + 教学班 + 学生 + 教师（更正窗用）+ 选课名单（学生候选用）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/terms?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/classes?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/students?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/teachers?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/enrollments?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                termRows = (results[1] && results[1].items) || [];
                classRows = (results[2] && results[2].items) || [];
                studentRows = (results[3] && results[3].items) || [];
                teacherRows = (results[4] && results[4].items) || [];
                enrollmentRows = (results[5] && results[5].items) || [];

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
                studentMap = {};
                Ext.each(studentRows, function (item) {
                    studentMap[item.id] = item.name + '（' + item.studentNo + '）';
                });
                S_Student.getStore().loadData(studentOptions('全部学生'));
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，成绩照常浏览
            });
        }

        // 四项分数是三种表单共用的一段；totalScore 只由服务端算，页面不填也不回显成"预计值"
        function scoreFields() {
            return [{
                name: 'usualScore',
                fieldLabel: '平时成绩',
                xtype: 'numberfield',
                minValue: 0,
                maxValue: 100,
                decimalPrecision: 2,
                allowBlank: false,
                blankText: '平时成绩为 0-100'
            }, {
                name: 'midtermScore',
                fieldLabel: '期中成绩',
                xtype: 'numberfield',
                minValue: 0,
                maxValue: 100,
                decimalPrecision: 2,
                allowBlank: false,
                blankText: '平时成绩为 0-100'
            }, {
                name: 'finalScore',
                fieldLabel: '期末成绩',
                xtype: 'numberfield',
                minValue: 0,
                maxValue: 100,
                decimalPrecision: 2,
                allowBlank: false,
                blankText: '平时成绩为 0-100'
            }, {
                name: 'gradePoint',
                fieldLabel: '绩点',
                xtype: 'numberfield',
                minValue: 0,
                maxValue: 20,
                decimalPrecision: 2,
                emptyText: '可空，0-20'
            }];
        }

        function numberOrNull(value) {
            return value === '' || value === null || value === undefined ? null : Number(value);
        }


        // record 为空是新增（教学班与学生可选）；带 record 是改已有行，定位键锁死
        function openEditor(record) {
            var isEdit = !!record,
                items = [],
                form, school, teachingClass, student, win;

            if (isEdit) {
                items = [{
                    xtype: 'displayfield',
                fieldLabel: '平时成绩',
                    value: Ext.String.htmlEncode((classMap[record.get('teachingClassId')] || '未知教学班') +
                        ' · ' + (studentMap[record.get('studentId')] || '未知学生')) +
                        '<span class="hui-cell-sub">教学班与学生不可改：改了就等于另起一行，原来那行仍然留着</span>'
                }, {
                    xtype: 'hidden',
                    name: 'teachingClassId'
                }, {
                    xtype: 'hidden',
                    name: 'studentId'
                }].concat(scoreFields());
            } else {
                items = [{
                    itemId: 'schoolPick',
                fieldLabel: '平时成绩',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择学校',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'teachingClassId',
                fieldLabel: '平时成绩',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择教学班（限所选学校）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'studentId',
                    fieldLabel: '学生',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择学校',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    xtype: 'displayfield',
                    hideLabel: true,
                    value: '学校只用来筛教学班，不提交；成绩行的学校与学期由服务端按教学班带出。' +
                        '学生名单取该班的在读学生。'
                }].concat(scoreFields());
            }

            form = Ext.create({
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    anchor: '100%',
                    labelWidth: 100,
                    msgTarget: 'under'
                },
                items: items
            });

            if (!isEdit) {
                school = form.down('#schoolPick');
                teachingClass = form.down('[name=teachingClassId]');
                student = form.down('[name=studentId]');
                school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                    return item.value !== '';
                }));
                school.on('select', function (combo, selected) {
                    reseed(teachingClass, classOptions(selected[0].get('value'), '', ''), '');
                    reseed(student, [], '');
                });
                teachingClass.on('select', function (combo, selected) {
                    reseed(student, rosterOptions(selected[0].get('value')), '');
                });
                var presetSchoolId = S_School.getValue() || '';

                if (presetSchoolId) {
                    school.setValue(presetSchoolId);
                    reseed(teachingClass, classOptions(presetSchoolId, S_Term.getValue(), ''), '');
                    teachingClass.setValue(S_Class.getValue() || null);
                    if (teachingClass.getValue()) {
                        student.getStore().loadData(rosterOptions(teachingClass.getValue()));
                    }
                }
            } else {
                // record.data 里就有两个定位键与四项分数，hidden 字段直接吃到
                form.getForm().setValues(record.data);
            }

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑成绩 · ' + (studentMap[record.get('studentId')] || '未知学生') : '录入成绩',
                width: 470,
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
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        // 没有 schoolId 这个入参：新增窗的"所属学校"不带 name，getValues 自然不会带上
                        button.setDisabled(true).setText('保存中...');

                        Hui.util.Api.request({
                            url: 'admin/school/teaching-operation/grades/save',
                            method: 'POST',
                            data: {
                                teachingClassId: values.teachingClassId,
                                studentId: values.studentId,
                                usualScore: Number(values.usualScore),
                                midtermScore: Number(values.midtermScore),
                                finalScore: Number(values.finalScore),
                                gradePoint: numberOrNull(values.gradePoint)
                            }
                        }).then(function () {
                            Ext.toast('保存成功，总分由服务端按成绩构成计算');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('保存');
                            Ext.toast(error.title || '保存失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openCorrectDialog(record) {
            var form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {
                        anchor: '100%',
                        labelWidth: 100,
                        msgTarget: 'under'
                    },
                    items: [{
                        xtype: 'displayfield',
                fieldLabel: '平时成绩',
                    value: Ext.String.htmlEncode((classMap[record.get('teachingClassId')] || '未知教学班') +
                            ' · ' + (studentMap[record.get('studentId')] || '未知学生') +
                            ' · 当前总分 ' + Ext.util.Format.number(record.get('totalScore'), '0,0.00'))
                    }, {
                        xtype: 'hidden',
                        name: 'teachingClassId'
                    }, {
                        xtype: 'hidden',
                        name: 'studentId'
                    }].concat(scoreFields()).concat([{
                        name: 'changedByTeacherId',
                        fieldLabel: '更正操作教师',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择教师（限该行所属学校）',
                        store: {fields: ['value', 'text'], data: []}
                    }, {
                        name: 'reason',
                        fieldLabel: '更正原因',
                        xtype: 'textarea',
                        maxLength: 500,
                        allowBlank: false,
                        blankText: '更正原因必填',
                        emptyText: '写入成绩更正日志，服务端不校验纯空白以外的格式'
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        value: '更正只允许作用于已发布成绩；总分按当前成绩构成重算，状态与发布时间不变。' +
                            '更正日志没有查询端点，提交后在本页看不到历史记录。'
                    }])
                }),
                teacher = form.down('[name=changedByTeacherId]'),
                win;

            form.getForm().setValues(record.data);
            teacher.getStore().loadData(teacherOptions(record.get('schoolId')));

            win = Ext.create('Ext.window.Window', {
                title: '更正已发布成绩',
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
                    text: '确认更正',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('保存中...');

                        Hui.util.Api.request({
                            url: 'admin/school/teaching-operation/grades/correct',
                            method: 'POST',
                            data: {
                                teachingClassId: values.teachingClassId,
                                studentId: values.studentId,
                                usualScore: Number(values.usualScore),
                                midtermScore: Number(values.midtermScore),
                                finalScore: Number(values.finalScore),
                                gradePoint: numberOrNull(values.gradePoint),
                                changedByTeacherId: values.changedByTeacherId,
                                reason: values.reason
                            }
                        }).then(function () {
                            Ext.toast('已更正并记录审计');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确认更正');
                            Ext.toast(error.title || '更正失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }


        // 成绩构成：入参带 SchoolId 且要求教学班属于该校；**没有查询端点**，所以每次打开都是空权重
        function openSchemeDialog() {
            var form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {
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
                        blankText: '请选择学校',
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
                        blankText: '请选择教学班（限本校）',
                        store: {fields: ['value', 'text'], data: []}
                    }, {
                        xtype: 'displayfield',
                        itemId: 'schemeNote',
                        hideLabel: true,
                        value: '选定教学班后自动带出该班当前成绩构成。'
                    }, {
                        name: 'usualWeight',
                        fieldLabel: '平时权重(%)',
                        xtype: 'numberfield',
                        minValue: 0,
                        maxValue: 100,
                        decimalPrecision: 2,
                        allowBlank: false,
                        blankText: '0-100'
                    }, {
                        name: 'midtermWeight',
                        fieldLabel: '期中权重(%)',
                        xtype: 'numberfield',
                        minValue: 0,
                        maxValue: 100,
                        decimalPrecision: 2,
                        allowBlank: false,
                        blankText: '0-100'
                    }, {
                        name: 'finalWeight',
                        fieldLabel: '期末权重(%)',
                        xtype: 'numberfield',
                        minValue: 0,
                        maxValue: 100,
                        decimalPrecision: 2,
                        allowBlank: false,
                        blankText: '0-100'
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        value: '三项合计必须等于 100，否则整条不保存；该班已有已提交或已发布成绩时不能再改构成。'
                    }]
                }),
                school = form.down('[name=schoolId]'),
                teachingClass = form.down('[name=teachingClassId]'),
                usual = form.down('[name=usualWeight]'),
                midterm = form.down('[name=midtermWeight]'),
                final = form.down('[name=finalWeight]'),
                presetSchoolId = S_School.getValue() || '',
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));
            // 构成回显只需要 teachingClassId；未配置时服务端返回实际使用的默认权重。
            function loadScheme(teachingClassId) {
                if (!teachingClassId) {
                    return;
                }
                form.down('#schemeNote').setValue('正在读取当前构成...');
                Hui.util.Api.request({
                    url: 'admin/school/teaching-operation/grades/scheme?teachingClassId=' + teachingClassId
                }).then(function (scheme) {
                    usual.setValue(scheme.usualWeight);
                    midterm.setValue(scheme.midtermWeight);
                    final.setValue(scheme.finalWeight);
                    form.down('#schemeNote').setValue(scheme.isDefault
                        ? '该班未设置成绩构成，上面三项是计算总分实际使用的默认权重（30 / 20 / 50）。'
                        : '该班已设置成绩构成' + (scheme.updatedAt ? '，最近变更 ' + timeText(scheme.updatedAt)
                            : '，保存后未再改过') + '。');
                }, function (error) {
                    form.down('#schemeNote').setValue('当前构成读取失败：' +
                        Ext.String.htmlEncode(error.title || '请求失败 (' + error.status + ')'));
                });
            }

            school.on('select', function (combo, selected) {
                reseed(teachingClass, classOptions(selected[0].get('value'), '', ''), '');
                // 换学校后原来的教学班已不在候选里，权重直接清掉。
                usual.setValue(null);
                midterm.setValue(null);
                final.setValue(null);
                form.down('#schemeNote').setValue('选定教学班后自动带出该班当前成绩构成。');
            });
            teachingClass.on('select', function (combo, selected) {
                loadScheme(selected[0].get('value'));
            });
            if (presetSchoolId) {
                school.setValue(presetSchoolId);
                reseed(teachingClass, classOptions(presetSchoolId, S_Term.getValue(), ''), '');
                teachingClass.setValue(S_Class.getValue() || null);
                loadScheme(teachingClass.getValue());
            }

            win = Ext.create('Ext.window.Window', {
                title: '设置成绩构成',
                width: 470,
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
                    text: '保存构成',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values, total;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        total = Number(values.usualWeight) + Number(values.midtermWeight) + Number(values.finalWeight);
                        if (Math.abs(total - 100) > 1e-9) {
                            Ext.toast('合计 ' + total + '，服务端会拒「成绩构成权重合计必须为 100%。」');
                            return;
                        }
                        button.setDisabled(true).setText('保存中...');

                        Hui.util.Api.request({
                            url: 'admin/school/teaching-operation/grades/scheme',
                            method: 'POST',
                            data: {
                                schoolId: values.schoolId,
                                teachingClassId: values.teachingClassId,
                                usualWeight: Number(values.usualWeight),
                                midtermWeight: Number(values.midtermWeight),
                                finalWeight: Number(values.finalWeight)
                            }
                        }).then(function () {
                            Ext.toast('成绩构成已保存，已有草稿成绩行的总分在下次保存时才会按新构成重算');
                            win.close();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('保存构成');
                            Ext.toast(error.title || '保存失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }


        // 提交与发布都只吃路径上的 teachingClassId，是对整个班的一次性状态推进
        function openClassActionDialog(isPublish) {
            var form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {
                        anchor: '100%',
                        labelWidth: 100,
                        msgTarget: 'under'
                    },
                    items: [{
                        itemId: 'schoolPick',
                fieldLabel: '平时成绩',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择学校',
                        store: {fields: ['value', 'text'], data: []}
                    }, {
                        name: 'teachingClassId',
                fieldLabel: '平时成绩',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                    blankText: '请选择学校',
                        store: {fields: ['value', 'text'], data: []}
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        value: isPublish
                            ? '发布只把该班“已提交”的成绩行改成“已发布”并写上发布时间；没有已提交的成绩时不能发布。'
                            : '提交要求该班“草稿”行数与在读人数一致；有学生成绩没录入时不能提交，教学班没有在读学生时也不能提交。'
                    }]
                }),
                school = form.down('#schoolPick'),
                teachingClass = form.down('[name=teachingClassId]'),
                presetSchoolId = S_School.getValue() || '',
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));
            school.on('select', function (combo, selected) {
                reseed(teachingClass, classOptions(selected[0].get('value'), '', ''), '');
            });
            if (presetSchoolId) {
                school.setValue(presetSchoolId);
                reseed(teachingClass, classOptions(presetSchoolId, S_Term.getValue(), ''), '');
                teachingClass.setValue(S_Class.getValue() || null);
            }

            win = Ext.create('Ext.window.Window', {
                title: isPublish ? '发布本班成绩' : '提交本班成绩',
                width: 470,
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
                    text: isPublish ? '发布' : '提交',
                    handler: function () {
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        win.close();
                        Ext.Msg.confirm(isPublish ? '发布课程成绩' : '提交本班成绩',
                            isPublish
                                ? '确定发布该教学班已提交的成绩？发布后只能走"更正"，并且每笔都会留审计。'
                                : '确定提交该教学班的草稿成绩？提交后不能再直接修改。',
                            function (choice) {
                                if (choice !== 'yes') {
                                    return;
                                }
                                Hui.util.Api.request({
                                    url: 'admin/school/teaching-operation/grades/' + values.teachingClassId +
                                        (isPublish ? '/publish' : '/submit'),
                                    method: 'POST'
                                }).then(function () {
                                    Ext.toast(isPublish ? '已发布' : '已提交');
                                    ReloadGrid();
                                }).catch(function (error) {
                                    Ext.toast(error.title || '操作失败 (' + error.status + ')');
                                });
                            });
                    }
                }]
            });

            win.show();
        }

        // 变更历史是分页端点，窗口内使用独立 Store 与分页条。
        function openChangesDialog(record) {
            var h_store = Ext.create('Ext.data.JsonStore', {
                    pageSize: 100,
                    fields: ['id', 'gradeId', 'oldUsualScore', 'oldMidtermScore', 'oldFinalScore', 'oldTotalScore',
                        'newUsualScore', 'newMidtermScore', 'newFinalScore', 'newTotalScore', 'reason',
                        'changedByTeacherId', 'changedByTeacherName', 'changedAt'],
                    proxy: {
                        type: 'ajax',
                        url: Hui.util.Api.absUrl('admin/school/teaching-operation/grades/' +
                            record.get('id') + '/changes'),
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
                        load: function (store, rows, successful, operation) {
                            var error;

                            if (successful) {
                                return;
                            }
                            error = Hui.util.Api.buildError(operation);
                            Ext.toast(error.title || '请求失败 (' + error.status + ')');
                        }
                    }
                }),
                h_grid = Ext.create('Ext.grid.Panel', {
                    cls: 'hui-erp-grid',
                    border: false,
                    flex: 1,
                    sortableColumns: false,
                    store: h_store,
                    viewConfig: {
                        deferEmptyText: false,
                        emptyText: '暂无更正历史',
                        stripeRows: true,
                        enableTextSelection: true
                    },
                    columns: [{
                        text: '更正时间',
                        dataIndex: 'changedAt',
                        width: 130,
                        renderer: timeText
                    }, {
                        text: '更正教师',
                        dataIndex: 'changedByTeacherName',
                        width: 110,
                        renderer: Hui.util.GridCrud.qtipOf(textOrDash)
                    }, {
                        text: '旧平时',
                        dataIndex: 'oldUsualScore',
                        width: 76,
                        align: 'right',
                        renderer: scoreText
                    }, {
                        text: '旧期中',
                        dataIndex: 'oldMidtermScore',
                        width: 76,
                        align: 'right',
                        renderer: scoreText
                    }, {
                        text: '旧期末',
                        dataIndex: 'oldFinalScore',
                        width: 76,
                        align: 'right',
                        renderer: scoreText
                    }, {
                        text: '旧总分',
                        dataIndex: 'oldTotalScore',
                        width: 76,
                        align: 'right',
                        renderer: scoreText
                    }, {
                        text: '新平时',
                        dataIndex: 'newUsualScore',
                        width: 76,
                        align: 'right',
                        renderer: scoreText
                    }, {
                        text: '新期中',
                        dataIndex: 'newMidtermScore',
                        width: 76,
                        align: 'right',
                        renderer: scoreText
                    }, {
                        text: '新期末',
                        dataIndex: 'newFinalScore',
                        width: 76,
                        align: 'right',
                        renderer: scoreText
                    }, {
                        text: '新总分',
                        dataIndex: 'newTotalScore',
                        width: 76,
                        align: 'right',
                        renderer: scoreText
                    }, {
                        text: '原因',
                        dataIndex: 'reason',
                        flex: 1,
                        renderer: Hui.util.GridCrud.qtipOf(textOrDash)
                    }],
                    bbar: {xtype: 'hui-paging'}
                }),
                win = Ext.create('Ext.window.Window', {
                    title: '成绩变更历史',
                    width: 900,
                    height: 320,
                    modal: true,
                    constrain: true,
                    layout: {type: 'vbox', align: 'stretch'},
                    items: [h_grid],
                    buttons: [{
                        text: '关闭',
                        handler: function () {
                            win.close();
                        }
                    }]
                });

            win.show();
            h_store.loadPage(1);
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else if (target.getAttribute('data-act') === 'changes') {
                openChangesDialog(record);
            } else {
                openCorrectDialog(record);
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
                text: '录入成绩',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openEditor(null);
                }
            }),
            schemeBtn = Ext.create('Ext.button.Button', {
                text: '成绩构成',
                iconCls: 'x-fa fa-calculator',
                ui: 'default-toolbar',
                handler: openSchemeDialog
            }),
            submitBtn = Ext.create('Ext.button.Button', {
                text: '提交本班',
                iconCls: 'x-fa fa-upload',
                ui: 'default-toolbar',
                handler: function () {
                    openClassActionDialog(false);
                }
            }),
            publishBtn = Ext.create('Ext.button.Button', {
                text: '发布本班',
                iconCls: 'x-fa fa-bullhorn',
                ui: 'default-toolbar',
                handler: function () {
                    openClassActionDialog(true);
                }
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_School, S_Term, S_Class, S_Student, S_Status, searchBtn, resetBtn]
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
                items: [addBtn, schemeBtn, '-', submitBtn, publishBtn]
            }]
        }];

        me.callParent(arguments);

        me.on('afterrender', loadSources, me, { single: true });
    }
});

