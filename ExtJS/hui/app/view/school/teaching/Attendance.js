Ext.define('Hui.view.school.teaching.Attendance', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-teaching-attendance',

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

    // 考勤：契约源 SchoolTeachingOperationAdminController.attendance 段 + SchoolTeachingOperationAdminService。
    // SchoolAttendanceQuery 继承 SchoolAdminQuery，连 SchoolId 都没有：服务端只吃 sessionId/studentId/status，
    // 所以查询条不放学校与学期（放了也不过滤），课次候选整表取；基类 keyword/enabled 同样不用，不给关键词框。
    // 排序 RecordedAt desc；投影没有 createdAt/updatedAt，RecordedAt 是 DateTime（UTC 下发，按本地时区打印）。
    // save 入参没有 Id：按（课次, 学生）覆盖写入，且没有删除考勤的端点。改课次或改学生不是"移动记录"而是新增一行，
    // 旧行永久留在表里，所以编辑窗把课次与学生锁死，只放开状态/记录教师/备注。
    // 状态五项写在服务源码的白名单数组里（NORMAL/LATE/EARLY/ABSENT/LEAVE），所以出封闭下拉；
    // 存量白名单外的脏值原样显示，编辑时 combo 取不到该项，必须重选才能提交。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            classMap = {},
            sessionRows = [],
            studentRows = [],
            studentMap = {},
            teacherRows = [],
            teacherMap = {},
            enrollmentRows = [],
            statusOptions = [{value: '', text: '全部状态'}, {value: 'NORMAL', text: '正常 NORMAL'},
                {value: 'LATE', text: '迟到 LATE'}, {value: 'EARLY', text: '早退 EARLY'},
                {value: 'ABSENT', text: '缺勤 ABSENT'}, {value: 'LEAVE', text: '请假 LEAVE'}],
            statusMap = {NORMAL: {text: '正常', cls: 'hui-tag-ok'}, LATE: {text: '迟到', cls: 'hui-tag-warn'},
                EARLY: {text: '早退', cls: 'hui-tag-warn'}, ABSENT: {text: '缺勤', cls: 'hui-tag-off'},
                LEAVE: {text: '请假', cls: 'hui-tag-warn'}};

        function unknownText(label) {
            return '<span class="hui-cell-sub">（' + label + '）</span>';
        }

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : unknownText('未知学校');
        }

        function studentText(value) {
            return studentMap[value] ? Ext.String.htmlEncode(studentMap[value]) : unknownText('未知学生');
        }

        function teacherText(value) {
            if (!value) {
                return '—';
            }
            return teacherMap[value] ? Ext.String.htmlEncode(teacherMap[value]) : unknownText('未知教师');
        }

        function findSession(value) {
            return Ext.Array.findBy(sessionRows, function (item) {
                return item.id === value;
            });
        }

        // 课次日期是 DateOnly，原样截前 10 位，转成 Date 再打印会因时区挪一天
        function sessionText(value) {
            var row = findSession(value);

            if (!row) {
                return unknownText('未知课次');
            }
            return Ext.String.htmlEncode(String(row.sessionDate).slice(0, 10) + ' 第' + row.startSection +
                '-' + row.endSection + ' 节') +
                '<span class="hui-cell-sub"> ' +
                Ext.String.htmlEncode(classMap[row.teachingClassId] || '未知教学班') + '</span>';
        }

        function statusText(value) {
            if (!statusMap[value]) {
                return Ext.String.htmlEncode(String(value));
            }
            return '<span class="hui-tag ' + statusMap[value].cls + '">' + statusMap[value].text + '</span>';
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function remarkText(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        //#region 查询控件
        var S_Session = Ext.create('Ext.form.field.ComboBox', {
                width: 300,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                emptyText: '全部课次',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部课次'}]},
                value: ''
            }),
            S_Student = Ext.create('Ext.form.field.ComboBox', {
                width: 200,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学生'}]},
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 140,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: statusOptions},
                value: ''
            });

        function GetSearch() {
            return {
                sessionId: S_Session.getValue() || '',
                studentId: S_Student.getValue() || '',
                status: S_Status.getValue() || ''
            };
        }
        //#endregion

        //#region 候选构造
        function studentOptions(allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(studentRows, function (item) {
                list.push({value: item.id, text: item.name + '（' + item.studentNo + '）'});
            });
            return list;
        }

        // 课次候选整表来，文字里带上日期、节次与教学班，够定位
        function sessionOptions(allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(sessionRows, function (item) {
                list.push({value: item.id,
                    text: String(item.sessionDate).slice(0, 10) + ' 第' + item.startSection + '-' + item.endSection +
                        ' 节（' + (classMap[item.teachingClassId] || '未知教学班') + '）'});
            });
            return list;
        }

        // 录入窗的学生候选 = 该课次教学班的 ACTIVE 在选名单：服务端就只认这一条（学生不在当前教学班 → 403）
        function rosterOptions(sessionId) {
            var list = [],
                session = findSession(sessionId);

            if (!session) {
                return list;
            }
            Ext.each(enrollmentRows, function (item) {
                if (item.teachingClassId === session.teachingClassId && item.status === 'ACTIVE') {
                    list.push({value: item.studentId,
                        text: studentMap[item.studentId] || '未知学生（' + item.studentId + '）'});
                }
            });
            return list;
        }

        // 记录教师服务端一行校验都没有（存在性、同校、启用都不查），交什么写什么，所以候选只按课次所属学校取、不过滤启用
        function teacherOptions(schoolId, keepId) {
            var list = [{value: '', text: '（不登记教师）'}],
                keepFound = !keepId;

            Ext.each(teacherRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.employeeNo + '）'});
                    if (item.id === keepId) {
                        keepFound = true;
                    }
                }
            });
            // 行上可能挂着别校或已删的教师 id：候选里补上原值，别让它在下拉里消失
            if (!keepFound) {
                list.push({value: keepId,
                    text: (teacherMap[keepId] || '未知教师') + '（原登记值，改选或留空都会覆盖）'});
            }
            return list;
        }

        function reseed(combo, list, keep) {
            combo.getStore().loadData(list);
            if (keep && !combo.store.findRecord('value', keep)) {
                combo.setValue('');
            }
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
            fields: ['id', 'schoolId', 'sessionId', 'studentId', 'status', 'remark', 'recordedByTeacherId', 'recordedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/teaching-operation/attendance'),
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
                emptyText: '选择课次后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '学校',
                dataIndex: 'schoolId',
                width: 140,
                renderer: schoolText
            }, {
                text: '课次',
                dataIndex: 'sessionId',
                width: 250,
                renderer: sessionText
            }, {
                text: '学生',
                dataIndex: 'studentId',
                width: 160,
                renderer: studentText
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90,
                renderer: statusText
            }, {
                text: '记录教师',
                dataIndex: 'recordedByTeacherId',
                width: 140,
                renderer: teacherText
            }, {
                text: '记录时间',
                dataIndex: 'recordedAt',
                width: 130,
                renderer: fmtDateTime
            }, {
                text: '备注',
                dataIndex: 'remark',
                width: 200,
                renderer: Hui.util.GridCrud.qtipOf(remarkText)
            }, {
                text: '操作', width: 70, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">修改</a>';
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
            S_Session.setValue('');
            S_Student.setValue('');
            S_Status.setValue('');
            Search();
        }

        // 候选：学校 + 教学班 + 课次 + 学生 + 教师 + 选课（课次与学生教师选课都只为定位与回显，不进查询条件）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/classes?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching-operation/sessions?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/students?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/teachers?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/enrollments?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [],
                    classes = (results[1] && results[1].items) || [];
                sessionRows = (results[2] && results[2].items) || [];
                studentRows = (results[3] && results[3].items) || [];
                teacherRows = (results[4] && results[4].items) || [];
                enrollmentRows = (results[5] && results[5].items) || [];

                schoolMap = {};
                Ext.each(schools, function (item) {
                    schoolMap[item.id] = item.name + '（' + item.code + '）';
                });
                classMap = {};
                Ext.each(classes, function (item) {
                    classMap[item.id] = item.name;
                });
                studentMap = {};
                Ext.each(studentRows, function (item) {
                    studentMap[item.id] = item.name + '（' + item.studentNo + '）';
                });
                teacherMap = {};
                Ext.each(teacherRows, function (item) {
                    teacherMap[item.id] = item.name + '（' + item.employeeNo + '）';
                });

                reseed(S_Session, sessionOptions('全部课次'), S_Session.getValue());
                reseed(S_Student, studentOptions('全部学生'), S_Student.getValue());
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，考勤照常浏览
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
                    xtype: 'component',
                    cls: 'hui-state-text',
                    style: 'padding:0 0 8px 4px',
                    html: '一个学生一次课只保留一条考勤，也不能单独删除：' +
                        '重复录入会顶掉上一条的状态、备注与记录教师。'
                }, isEdit ? {
                    xtype: 'displayfield',
                    itemId: 'sessionLabel',
                    fieldLabel: '课次'
                } : {
                    name: 'sessionId',
                    fieldLabel: '课次',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择课次',
                    store: {fields: ['value', 'text'], data: []}
                }, isEdit ? {
                    xtype: 'displayfield',
                    itemId: 'studentLabel',
                    fieldLabel: '学生'
                } : {
                    name: 'studentId',
                    fieldLabel: '学生',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择学生（该课次教学班的在选名单）',
                    emptyText: '先选课次',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'status',
                    fieldLabel: '考勤状态',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择考勤状态',
                    store: {fields: ['value', 'text'], data: statusOptions.slice(1)}
                }, {
                    name: 'recordedByTeacherId',
                    fieldLabel: '记录教师',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    emptyText: '（不登记教师）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'remark',
                    fieldLabel: '备注',
                    xtype: 'textarea',
                    height: 70,
                    maxLength: 300,
                    emptyText: '可空，仅去首尾空格（请假自动同步的行会带固定文案）'
                }].concat(isEdit ? [{xtype: 'hidden', name: 'sessionId'}, {xtype: 'hidden', name: 'studentId'}] : [])
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm(isEdit)),
                sessionField = form.down('[name=sessionId]'),
                studentField = form.down('[name=studentId]'),
                teacherField = form.down('[name=recordedByTeacherId]'),
                win;

            function syncTeacherList(schoolId, keepTeacherId) {
                teacherField.getStore().loadData(teacherOptions(schoolId, keepTeacherId));
            }

            // 换课次要连带重取在选名单与教师候选，学生不在新名单里就清空，别留给用户一条必然 403 的组合
            function syncBySession(sessionId, keepStudentId) {
                var session = findSession(sessionId);

                reseed(studentField, rosterOptions(sessionId), keepStudentId);
                syncTeacherList(session ? session.schoolId : '', '');
            }

            if (!isEdit) {
                sessionField.getStore().loadData(sessionOptions(''));
                sessionField.on('select', function (combo, selected) {
                    syncBySession(selected[0].get('value'), studentField.getValue());
                });
            }

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '修改考勤' : '录入考勤',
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
                        Save(win, button, form);
                    }
                }]
            });

            if (isEdit) {
                var sessionId = record.get('sessionId'),
                    session = findSession(sessionId);

                form.down('#sessionLabel').setRawValue(sessionText(sessionId));
                form.down('#studentLabel').setRawValue(studentText(record.get('studentId')));
                // 服务端按（课次, 学生）定位记录，改这两项只会新增一行、旧行留着，所以编辑窗锁死
                sessionField.setValue(sessionId);
                studentField.setValue(record.get('studentId'));
                // 编辑窗的学生是隐藏域，没有下拉要重取；课次行取不到时按记录自带学校兜底
                syncTeacherList(session ? session.schoolId : record.get('schoolId'), record.get('recordedByTeacherId'));
                form.getForm().setValues({
                    status: record.get('status'),
                    remark: record.get('remark')
                });
                teacherField.setValue(record.get('recordedByTeacherId'));
            } else {
                var presetSessionId = S_Session.getValue() || '';

                form.getForm().setValues({status: 'NORMAL'});
                if (presetSessionId) {
                    sessionField.setValue(presetSessionId);
                    syncBySession(presetSessionId, '');
                }
            }
            win.show();
        }

        function Save(win, button, form) {
            var basic = form.getForm(),
                values;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            // 可空 Guid 不能交空串（ASP.NET 绑 Guid? 时空串是模型错误），留空一律转 null
            if (!values.recordedByTeacherId) {
                values.recordedByTeacherId = null;
            }

            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/teaching-operation/attendance/save',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('已保存（同课次同学生为覆盖写入）');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'edit') {
                openEditor(record);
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
                text: '录入考勤',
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
            items: [S_Session, S_Student, S_Status, searchBtn, resetBtn]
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
