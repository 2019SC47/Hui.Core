Ext.define('Hui.view.school.teaching.Session', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-teaching-session',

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

    // 实际课次：契约源 SchoolTeachingOperationAdminController.sessions 段 + SchoolTeachingOperationAdminService。
    // schoolScoped；无单条 GET，编辑用行回填；排序 SessionDate desc → StartSection asc；投影没有 createdAt/updatedAt。
    // SessionDate 是 DateOnly：收发都是 yyyy-MM-dd，列上原样显字符串，不做时区换算。
    // 状态与来源的字面值写在源码里（生成固定 SCHEDULED/SCHEDULE、DTO 默认 MANUAL、冲突与请假链都判 CANCELLED），
    // 所以这两处出封闭下拉；存量映射外的值原样显示。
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
            roomRows = [],
            scheduleRows = [],
            weekDayMap = {1: '周一', 2: '周二', 3: '周三', 4: '周四', 5: '周五', 6: '周六', 7: '周日'},
            statusOptions = [{value: '', text: '全部状态'}, {value: 'SCHEDULED', text: '已排定 SCHEDULED'},
                {value: 'CANCELLED', text: '已取消 CANCELLED'}],
            statusMap = {SCHEDULED: '已排定', CANCELLED: '已取消'},
            sourceOptions = [{value: 'SCHEDULE', text: '课表生成 SCHEDULE'}, {value: 'MANUAL', text: '手动登记 MANUAL'}],
            sourceMap = {SCHEDULE: '课表生成', MANUAL: '手动登记'};

        function unknownText(label) {
            return '<span class="hui-cell-sub">（' + label + '）</span>';
        }

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : unknownText('未知学校');
        }

        // 学期名称由 academicYear + semester 现拼：Core 的 name 是自由文本，不能当展示口径
        function termText(value) {
            return termMap[value] ? Ext.String.htmlEncode(termMap[value]) : unknownText('未知学期');
        }

        function classText(value) {
            return classMap[value] ? Ext.String.htmlEncode(classMap[value]) : unknownText('未知教学班');
        }

        function teacherText(value) {
            return teacherMap[value] ? Ext.String.htmlEncode(teacherMap[value]) : unknownText('未知教师');
        }

        function roomText(value) {
            return roomMap[value] ? Ext.String.htmlEncode(roomMap[value]) : unknownText('未知教室');
        }

        // DateOnly 直接显服务端给的 yyyy-MM-dd，转成 Date 再打印会因时区挪一天
        function dateText(value) {
            return value ? Ext.String.htmlEncode(String(value).slice(0, 10)) : '—';
        }

        function sectionText(value, meta, record) {
            return record.get('startSection') + ' - ' + record.get('endSection');
        }

        function statusText(value) {
            return statusMap[value] ? Ext.String.htmlEncode(statusMap[value]) +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>'
                : Ext.String.htmlEncode(String(value));
        }

        function sourceText(value) {
            return sourceMap[value] ? Ext.String.htmlEncode(sourceMap[value]) +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>'
                : Ext.String.htmlEncode(String(value));
        }

        function topicText(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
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
            S_Date = Ext.create('Ext.form.field.Date', {
                width: 130,
                format: 'Y-m-d',
                emptyText: '课次日期'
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
            var date = S_Date.getValue();

            return {
                schoolId: S_School.getValue() || '',
                termId: S_Term.getValue() || '',
                teachingClassId: S_Class.getValue() || '',
                // DateOnly 只吃 yyyy-MM-dd，datefield 直接交出去会被序列化成带时区的 datetime
                date: date ? Ext.Date.format(date, 'Y-m-d') : '',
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

        // 课次页的教师与教室都只判"属于本校"，服务端不看 Enabled（与排课页相反），所以候选不做启用过滤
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

        // 来源课表可空，且服务端要求该课表属于所选教学班，所以候选按班取
        function scheduleOptions(teachingClassId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(scheduleRows, function (item) {
                if (!teachingClassId || item.teachingClassId === teachingClassId) {
                    list.push({value: item.id,
                        text: (weekDayMap[item.dayOfWeek] || '星期' + item.dayOfWeek) +
                            ' 第' + item.startSection + '-' + item.endSection + ' 节'});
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
            fields: ['id', 'schoolId', 'termId', 'teachingClassId', 'scheduleId', 'sessionDate', 'teacherId',
                'classroomId', 'startSection', 'endSection', 'status', 'sourceType', 'topic'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/teaching-operation/sessions'),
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
                width: 140,
                renderer: termText
            }, {
                text: '教学班',
                dataIndex: 'teachingClassId',
                width: 160,
                renderer: classText
            }, {
                text: '课次日期',
                dataIndex: 'sessionDate',
                width: 100,
                renderer: dateText
            }, {
                text: '节次',
                dataIndex: 'startSection',
                width: 70,
                align: 'center',
                renderer: sectionText
            }, {
                text: '教师',
                dataIndex: 'teacherId',
                width: 120,
                renderer: teacherText
            }, {
                text: '教室',
                dataIndex: 'classroomId',
                width: 150,
                renderer: roomText
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 130,
                renderer: statusText
            }, {
                text: '来源',
                dataIndex: 'sourceType',
                width: 130,
                renderer: sourceText
            }, {
                text: '主题',
                dataIndex: 'topic',
                width: 140,
                renderer: Hui.util.GridCrud.qtipOf(topicText)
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
            S_Date.setValue(null);
            S_Status.setValue('');
            reseed(S_Term, termOptions('', '全部学期'), '');
            reseed(S_Class, classOptions('', '', '全部教学班'), '');
            // 依赖候选重取后显式清值，避免留下看不见但仍参与过滤的旧值
            S_Term.setValue('');
            S_Class.setValue('');
            Search();
        }

        // 候选：学校 + 学期 + 教学班 + 教师 + 教室 + 课表（课表只给编辑窗的来源下拉用）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/terms?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/classes?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/teachers?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/classrooms?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/schedules?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                termRows = (results[1] && results[1].items) || [];
                classRows = (results[2] && results[2].items) || [];
                teacherRows = (results[3] && results[3].items) || [];
                roomRows = (results[4] && results[4].items) || [];
                scheduleRows = (results[5] && results[5].items) || [];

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
                // 候选拉不到只影响回显与下拉，课次照常浏览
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
                    name: 'sessionDate',
                    fieldLabel: '课次日期',
                    xtype: 'datefield',
                    format: 'Y-m-d',
                    allowBlank: false,
                    blankText: '课次日期必填（yyyy-MM-dd）'
                }, {
                    name: 'startSection',
                    fieldLabel: '开始节次',
                    xtype: 'numberfield',
                    minValue: 1,
                    maxValue: 30,
                    decimalPrecision: 0,
                    allowBlank: false,
                    blankText: '节次为 1-30 的整数'
                }, {
                    name: 'endSection',
                    fieldLabel: '结束节次',
                    xtype: 'numberfield',
                    minValue: 1,
                    maxValue: 30,
                    decimalPrecision: 0,
                    allowBlank: false,
                    blankText: '节次为 1-30 的整数'
                }, {
                    name: 'teacherId',
                    fieldLabel: '教师',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择教师（限本校）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'classroomId',
                    fieldLabel: '教室',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择教室（限本校）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'scheduleId',
                    fieldLabel: '来源课表',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    emptyText: '（不关联课表）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'status',
                    fieldLabel: '课次状态',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择课次状态',
                    store: {fields: ['value', 'text'], data: statusOptions.slice(1)}
                }, {
                    name: 'sourceType',
                    fieldLabel: '课次来源',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择课次来源',
                    store: {fields: ['value', 'text'], data: sourceOptions}
                }, {
                    name: 'topic',
                    fieldLabel: '主题',
                    maxLength: 200,
                    emptyText: '可空，仅去首尾空格'
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                school = form.down('[name=schoolId]'),
                term = form.down('[name=termId]'),
                teachingClass = form.down('[name=teachingClassId]'),
                teacher = form.down('[name=teacherId]'),
                room = form.down('[name=classroomId]'),
                schedule = form.down('[name=scheduleId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 教师与教室只跟学校；教学班跟学校+学期；来源课表只跟教学班
            school.on('select', function (combo, selected) {
                var schoolId = selected[0].get('value');

                reseed(term, termOptions(schoolId, ''), term.getValue());
                reseed(teachingClass, classOptions(schoolId, term.getValue(), ''), teachingClass.getValue());
                reseed(teacher, teacherOptions(schoolId, ''), teacher.getValue());
                reseed(room, roomOptions(schoolId, ''), room.getValue());
            });

            term.on('select', function (combo, selected) {
                reseed(teachingClass, classOptions(school.getValue(), selected[0].get('value'), ''),
                    teachingClass.getValue());
            });

            teachingClass.on('select', function (combo, selected) {
                reseed(schedule, scheduleOptions(selected[0].get('value'), '（不关联课表）'), schedule.getValue());
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑课次 · ' + String(record.get('sessionDate')).slice(0, 10) : '新增课次',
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
                    sessionDate: record.get('sessionDate'),
                    startSection: record.get('startSection'),
                    endSection: record.get('endSection'),
                    status: record.get('status'),
                    sourceType: record.get('sourceType'),
                    topic: record.get('topic')
                });
                reseed(term, termOptions(record.get('schoolId'), ''), '');
                term.setValue(record.get('termId'));
                reseed(teachingClass, classOptions(record.get('schoolId'), record.get('termId'), ''), '');
                teachingClass.setValue(record.get('teachingClassId'));
                reseed(teacher, teacherOptions(record.get('schoolId'), ''), '');
                teacher.setValue(record.get('teacherId'));
                reseed(room, roomOptions(record.get('schoolId'), ''), '');
                room.setValue(record.get('classroomId'));
                reseed(schedule, scheduleOptions(record.get('teachingClassId'), '（不关联课表）'), '');
                // scheduleId 为空时不选，服务端按可空处理
                if (record.get('scheduleId')) {
                    schedule.setValue(record.get('scheduleId'));
                }
            } else {
                var presetSchoolId = S_School.getValue() || '';

                form.getForm().setValues({
                    schoolId: presetSchoolId || null,
                    status: 'SCHEDULED',
                    sourceType: 'MANUAL'
                });
                if (presetSchoolId) {
                    reseed(term, termOptions(presetSchoolId, ''), '');
                    reseed(teachingClass, classOptions(presetSchoolId, S_Term.getValue(), ''), '');
                    reseed(teacher, teacherOptions(presetSchoolId, ''), '');
                    reseed(room, roomOptions(presetSchoolId, ''), '');
                    // 查询条已选中的三项带进新增窗，省去重选
                    term.setValue(S_Term.getValue() || null);
                    teachingClass.setValue(S_Class.getValue() || null);
                    if (teachingClass.getValue()) {
                        schedule.getStore().loadData(scheduleOptions(S_Class.getValue(), '（不关联课表）'));
                    }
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
            values.sessionDate = Ext.Date.format(basic.findField('sessionDate').getValue(), 'Y-m-d');
            // 可空 Guid 不能交空串（ASP.NET 绑 Guid? 时空串是模型错误），留空一律转 null
            if (!values.scheduleId) {
                values.scheduleId = null;
            }

            if (Number(values.endSection) < Number(values.startSection)) {
                Ext.toast('结束节次不能早于开始节次。');
                return;
            }

            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/teaching-operation/sessions/save',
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
            Ext.Msg.confirm('删除课次',
                '确定删除 ' + String(record.get('sessionDate')).slice(0, 10) + ' 第' + record.get('startSection') +
                '-' + record.get('endSection') + ' 节的课次？已有考勤记录的课次不能删除，可改成"已取消"。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/teaching-operation/sessions/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }

        // 按课表生成：三个入参都可空到只剩学校+学期，返回 data 是本次新增的行数
        function openGenerateDialog() {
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
                        fieldLabel: '限定教学班',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        emptyText: '（整个学期）',
                        store: {fields: ['value', 'text'], data: []}
                    }]
                }),
                school = form.down('[name=schoolId]'),
                term = form.down('[name=termId]'),
                teachingClass = form.down('[name=teachingClassId]'),
                presetSchoolId = S_School.getValue() || '',
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            school.on('select', function (combo, selected) {
                var schoolId = selected[0].get('value');

                reseed(term, termOptions(schoolId, ''), term.getValue());
                reseed(teachingClass, classOptions(schoolId, term.getValue(), '（整个学期）'), teachingClass.getValue());
            });

            term.on('select', function (combo, selected) {
                reseed(teachingClass, classOptions(school.getValue(), selected[0].get('value'), '（整个学期）'),
                    teachingClass.getValue());
            });

            if (presetSchoolId) {
                school.setValue(presetSchoolId);
                reseed(term, termOptions(presetSchoolId, ''), '');
                reseed(teachingClass, classOptions(presetSchoolId, S_Term.getValue(), '（整个学期）'), '');
                term.setValue(S_Term.getValue() || null);
                teachingClass.setValue(S_Class.getValue() || null);
            }

            win = Ext.create('Ext.window.Window', {
                title: '按课表生成课次',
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
                    text: '生成',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        if (!values.teachingClassId) {
                            delete values.teachingClassId;
                        }
                        button.setDisabled(true).setText('生成中...');

                        Hui.util.Api.request({
                            url: 'admin/school/teaching-operation/sessions/generate',
                            method: 'POST',
                            data: values
                        }).then(function (count) {
                            // Api.request 已经把 ApiResponse.data 解出来，这里拿到的就是本次新增行数

                            Ext.toast(count > 0 ? '已生成 ' + count + ' 节课次（已存在的自动跳过）' :
                                '未生成课次：所选范围内没有课表，或课次已全部存在。');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('生成');
                            Ext.toast(error.title || '生成失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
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
            generateBtn = Ext.create('Ext.button.Button', {
                text: '按课表生成',
                iconCls: 'x-fa fa-refresh',
                ui: 'default-toolbar',
                handler: openGenerateDialog
            }),
            addBtn = Ext.create('Ext.button.Button', {
                text: '新增课次',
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
            items: [S_School, S_Term, S_Class, S_Date, S_Status, searchBtn, resetBtn]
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
                items: [addBtn, generateBtn]
            }]
        }];

        me.callParent(arguments);

        me.on('afterrender', loadSources, me, { single: true });
    }
});
