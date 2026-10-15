Ext.define('Hui.view.school.teaching.Schedule', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-teaching-schedule',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 排课：字段与 Core 的 SchoolScheduleDto / SaveSchoolScheduleInput 对齐。
    // schoolScoped；无单条 GET，编辑用行回填；排序 DayOfWeek → StartSection（都升序，与其它 School 页都不同）；
    // 列表不吃 keyword 也不吃 status/enabled（实体无这两列），所以查询条没有关键字框。
    // 星期 1=周一 有源码依据：SchoolTeachingOperationAdminService 生成课次用的是 firstMonday + (DayOfWeek - 1)。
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
            // Core 用 [Range(1,7)] 限定，课次生成按 1=周一 换算，因此这里出封闭下拉而不是文本框
            weekDayOptions = [{value: '', text: '全部星期'}, {value: '1', text: '周一'}, {value: '2', text: '周二'},
                {value: '3', text: '周三'}, {value: '4', text: '周四'}, {value: '5', text: '周五'},
                {value: '6', text: '周六'}, {value: '7', text: '周日'}],
            weekDayMap = {1: '周一', 2: '周二', 3: '周三', 4: '周四', 5: '周五', 6: '周六', 7: '周日'};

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

        function weekDayText(value) {
            return weekDayMap[value] || value;
        }

        function sectionText(value, meta, record) {
            return record.get('startSection') + ' - ' + record.get('endSection');
        }

        function weekText(value, meta, record) {
            return '第' + record.get('startWeek') + ' - ' + record.get('endWeek') + '周';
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
                width: 180,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学期'}]},
                value: ''
            }),
            S_Class = Ext.create('Ext.form.field.ComboBox', {
                width: 190,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部教学班'}]},
                value: ''
            }),
            S_Teacher = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部教师'}]},
                value: ''
            }),
            S_Room = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部教室'}]},
                value: ''
            }),
            S_WeekDay = Ext.create('Ext.form.field.ComboBox', {
                width: 100,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: weekDayOptions},
                value: ''
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                termId: S_Term.getValue() || '',
                teachingClassId: S_Class.getValue() || '',
                teacherId: S_Teacher.getValue() || '',
                classroomId: S_Room.getValue() || '',
                dayOfWeek: S_WeekDay.getValue() || ''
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

        // 教学班随学校+学期两维：服务端比 teachingClass.SchoolId 与 TermId，跨学期选班必被拒
        function classOptions(schoolId, termId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(classRows, function (item) {
                if ((!schoolId || item.schoolId === schoolId) && (!termId || item.termId === termId)) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        // 查询条不限停用（课表历史要能按人/按教室筛），编辑窗教师不走候选（由教学班带出）
        function teacherOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(teacherRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.employeeNo + '）'});
                }
            });
            return list;
        }

        function roomOptions(schoolId, allText, onlyEnabled) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(roomRows, function (item) {
                if (onlyEnabled && !item.enabled) {
                    return;
                }
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.buildingName + ' ' + item.roomNo + '）'});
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
            reseed(S_Teacher, teacherOptions(schoolId, '全部教师'), S_Teacher.getValue());
            reseed(S_Room, roomOptions(schoolId, '全部教室'), S_Room.getValue());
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
            fields: ['id', 'schoolId', 'termId', 'teachingClassId', 'teacherId', 'classroomId', 'dayOfWeek',
                'startSection', 'endSection', 'startWeek', 'endWeek', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/teaching/schedules'),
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
                text: '学期',
                dataIndex: 'termId',
                width: 150,
                renderer: termText
            }, {
                text: '教学班',
                dataIndex: 'teachingClassId',
                width: 170,
                renderer: classText
            }, {
                text: '任课教师',
                dataIndex: 'teacherId',
                width: 120,
                renderer: teacherText
            }, {
                text: '教室',
                dataIndex: 'classroomId',
                width: 160,
                renderer: roomText
            }, {
                text: '星期',
                dataIndex: 'dayOfWeek',
                width: 70,
                align: 'center',
                renderer: weekDayText
            }, {
                text: '节次',
                dataIndex: 'startSection',
                width: 80,
                align: 'center',
                renderer: sectionText
            }, {
                text: '周次',
                dataIndex: 'startWeek',
                width: 100,
                align: 'center',
                renderer: weekText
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
            reseed(S_Term, termOptions('', '全部学期'), '');
            reseed(S_Class, classOptions('', '', '全部教学班'), '');
            reseed(S_Teacher, teacherOptions('', '全部教师'), '');
            reseed(S_Room, roomOptions('', '全部教室'), '');
            S_WeekDay.setValue('');
            Search();
        }

        // 候选：学校 + 全校学期/教学班/教师/教室（四张清单按 500 条一次取回，页内按学校与学期切分）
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
                // 候选拉不到只影响回显与下拉，课表照常浏览
            });
        }

        function findClass(id) {
            return Ext.Array.findBy(classRows, function (item) {
                return item.id === id;
            });
        }

        function findRoom(id) {
            return Ext.Array.findBy(roomRows, function (item) {
                return item.id === id;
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
                    xtype: 'displayfield',
                    fieldLabel: '任课教师',
                    value: '选择教学班后自动带出'
                }, {
                    name: 'teacherId',
                    xtype: 'hidden'
                }, {
                    name: 'classroomId',
                    fieldLabel: '教室',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择教室（限本校且启用）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'dayOfWeek',
                    fieldLabel: '星期',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择星期（1-7，周一为一）',
                    store: {fields: ['value', 'text'], data: weekDayOptions.slice(1)}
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
                    name: 'startWeek',
                    fieldLabel: '开始周',
                    xtype: 'numberfield',
                    minValue: 1,
                    maxValue: 60,
                    decimalPrecision: 0,
                    allowBlank: false,
                    blankText: '周次为 1-60 的整数'
                }, {
                    name: 'endWeek',
                    fieldLabel: '结束周',
                    xtype: 'numberfield',
                    minValue: 1,
                    maxValue: 60,
                    decimalPrecision: 0,
                    allowBlank: false,
                    blankText: '周次为 1-60 的整数'
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                school = form.down('[name=schoolId]'),
                term = form.down('[name=termId]'),
                teachingClass = form.down('[name=teachingClassId]'),
                teacherField = form.down('[name=teacherId]'),
                teacherLabel = form.down('displayfield'),
                room = form.down('[name=classroomId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 教师只能由教学班带出：服务端要求 TeacherId 与教学班的任课教师逐字相等，给下拉等于给用户造 403
            function syncTeacher(classId) {
                var row = findClass(classId);

                teacherField.setValue(row ? row.teacherId : '');
                teacherLabel.setRawValue(row ? (teacherMap[row.teacherId] ?
                    Ext.String.htmlEncode(teacherMap[row.teacherId]) : unknownText('未知教师')) : '选择教学班后自动带出');
            }

            function syncRoomList(schoolId, keepRoomId) {
                var list = roomOptions(schoolId, '', true),
                    row = keepRoomId ? findRoom(keepRoomId) : null;

                // 候选被过滤时不能把行上已引用的教室抹掉：抹掉就成了空白下拉，看不出要重选谁
                if (row && !row.enabled) {
                    list.push({value: row.id, text: row.name + '（' + row.buildingName + ' ' + row.roomNo + '，已停用，保存前需重选）'});
                } else if (keepRoomId && !row) {
                    list.push({value: keepRoomId, text: '（原教室已不存在，保存前需重选）'});
                }
                reseed(room, list, '');
            }

            school.on('select', function (combo, selected) {
                var schoolId = selected[0].get('value');

                reseed(term, termOptions(schoolId, ''), term.getValue());
                reseed(teachingClass, classOptions(schoolId, term.getValue(), ''), teachingClass.getValue());
                syncRoomList(schoolId, '');
                if (!teachingClass.getValue()) {
                    syncTeacher('');
                }
            });

            term.on('select', function (combo, selected) {
                reseed(teachingClass, classOptions(school.getValue(), selected[0].get('value'), ''),
                    teachingClass.getValue());
            });

            teachingClass.on('select', function (combo, selected) {
                syncTeacher(selected[0].get('value'));
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑课表 · ' + record.get('startSection') + '-' + record.get('endSection') + ' 节' : '新增排课',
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
                    dayOfWeek: String(record.get('dayOfWeek')),
                    startSection: record.get('startSection'),
                    endSection: record.get('endSection'),
                    startWeek: record.get('startWeek'),
                    endWeek: record.get('endWeek')
                });
                reseed(term, termOptions(record.get('schoolId'), ''), '');
                term.setValue(record.get('termId'));
                reseed(teachingClass, classOptions(record.get('schoolId'), record.get('termId'), ''), '');
                teachingClass.setValue(record.get('teachingClassId'));
                syncRoomList(record.get('schoolId'), record.get('classroomId'));
                room.setValue(record.get('classroomId'));
                syncTeacher(record.get('teachingClassId'));
            } else {
                var presetSchoolId = S_School.getValue() || '';

                form.getForm().setValues({
                    schoolId: presetSchoolId || null,
                    startWeek: 1,
                    endWeek: 18
                });
                if (presetSchoolId) {
                    reseed(term, termOptions(presetSchoolId, ''), '');
                    reseed(teachingClass, classOptions(presetSchoolId, S_Term.getValue(), ''), '');
                    syncRoomList(presetSchoolId, '');
                    // 查询条已选中的三项带进新增窗，省去重选；不在候选里的旧值留空而不是带进提交
                    term.setValue(S_Term.getValue() || null);
                    teachingClass.setValue(S_Class.getValue() || null);
                    if (room.store.findRecord('value', S_Room.getValue())) {
                        room.setValue(S_Room.getValue());
                    }
                    syncTeacher(S_Class.getValue() || '');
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
            values.dayOfWeek = Number(values.dayOfWeek);

            // 节次与周次的先后由页面预拦（Core 也是这两条排在最前），三方时段冲突交给服务端裁决
            if (Number(values.endSection) < Number(values.startSection)) {
                Ext.toast('结束节次不能早于开始节次。');
                return;
            }
            if (Number(values.endWeek) < Number(values.startWeek)) {
                Ext.toast('结束周不能早于开始周。');
                return;
            }

            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/teaching/schedules/save',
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
            Ext.Msg.confirm('删除课表记录',
                '确定删除周' + weekDayText(record.get('dayOfWeek')) + ' 第' + record.get('startSection') + '-' +
                record.get('endSection') + ' 节的排课？删除后不会自动清理已生成的课次和考勤，且不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/teaching/schedules/' + record.get('id'),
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
                text: '新增排课',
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
            items: [S_School, S_Term, S_Class, S_Teacher, S_Room, S_WeekDay, searchBtn, resetBtn]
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
