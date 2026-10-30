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
    // 首次录入走 save，按（课次, 学生）覆盖且不写变更流水。已有记录改状态走 correct，撤销走 revoke：
    // 两者都要求本校教师和原因；撤销删除当前行，流水仍按课次可查。
    // 状态五项写在服务源码的白名单数组里（NORMAL/LATE/EARLY/ABSENT/LEAVE），所以出封闭下拉。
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
                LEAVE: {text: '请假', cls: 'hui-tag-warn'}, REVOKED: {text: '已撤销', cls: 'hui-tag-off'}};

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
                        text: studentMap[item.studentId] || '未知学生'});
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
                emptyText: '还没有考勤记录。选择课次后点查询，或先录入一条。',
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
                text: '操作', width: 210, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="correct">更正</a>' +
                        '<span class="hui-col-sep">|</span><a class="hui-link" data-act="revoke">撤销</a>' +
                        '<span class="hui-col-sep">|</span><a class="hui-link" data-act="changes">变更记录</a>';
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
                    html: '首次录入直接保存。同一学生同一课次再保存会覆盖，并且不留下变更记录。' +
                        '要改已有记录并写下原因，请用列表里的更正。'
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

        function openEditor() {
            var isEdit = false,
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

            var presetSessionId = S_Session.getValue() || '';

            form.getForm().setValues({status: 'NORMAL'});
            if (presetSessionId) {
                sessionField.setValue(presetSessionId);
                syncBySession(presetSessionId, '');
            }
            win.show();
        }

        function plainStudent(record) {
            return studentMap[record.get('studentId')] || '这名学生';
        }

        function plainSession(record) {
            var row = findSession(record.get('sessionId'));

            if (!row) {
                return '这节课';
            }
            return String(row.sessionDate).slice(0, 10) + ' 第' + row.startSection + '-' + row.endSection + '节';
        }

        // 更正和撤销的操作教师必须属于课次所在学校，不能交空值，也不把内部标识放进下拉文字。
        function operatorOptions(schoolId) {
            var list = [];

            Ext.each(teacherRows, function (item) {
                if (item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.employeeNo + '）'});
                }
            });
            return list;
        }

        function openAudit(record, mode) {
            var session = findSession(record.get('sessionId')),
                schoolId = session ? session.schoolId : record.get('schoolId'),
                options = operatorOptions(schoolId),
                known = Ext.Array.findBy(options, function (item) {
                    return item.value === record.get('recordedByTeacherId');
                }),
                isRevoke = mode === 'revoke',
                note = isRevoke
                    ? '撤销「' + Ext.String.htmlEncode(plainStudent(record)) + '」在「' +
                        Ext.String.htmlEncode(plainSession(record)) +
                        '」的考勤？这条考勤会从列表消失，变更记录仍保留。'
                    : '更正「' + Ext.String.htmlEncode(plainStudent(record)) + '」在「' +
                        Ext.String.htmlEncode(plainSession(record)) +
                        '」的考勤。变更前的状态和原因会留下记录。',
                items = [{
                    xtype: 'component',
                    cls: 'hui-state-text',
                    style: 'padding:0 0 8px 4px',
                    html: note
                }];

            if (!known && record.get('recordedByTeacherId')) {
                items.push({
                    xtype: 'component',
                    cls: 'hui-state-text',
                    style: 'padding:0 0 8px 4px',
                    html: '原记录教师不在这所学校的教师名单里，请重新选择操作教师。'
                });
            }
            if (!isRevoke) {
                items.push({
                    name: 'status',
                    fieldLabel: '考勤状态',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择考勤状态',
                    value: statusMap[record.get('status')] ? record.get('status') : 'NORMAL',
                    store: {fields: ['value', 'text'], data: statusOptions.slice(1)}
                }, {
                    name: 'remark',
                    fieldLabel: '备注',
                    xtype: 'textarea',
                    height: 70,
                    maxLength: 300,
                    value: record.get('remark') || ''
                });
            }
            items.push({
                name: 'changedByTeacherId',
                fieldLabel: '操作教师',
                xtype: 'combo',
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                allowBlank: false,
                blankText: '请选择操作教师',
                value: known ? known.value : '',
                store: {fields: ['value', 'text'], data: options}
            }, {
                name: 'reason',
                fieldLabel: '原因',
                xtype: 'textarea',
                height: 70,
                maxLength: 500,
                allowBlank: false,
                blankText: '请填写原因',
                emptyText: isRevoke ? '说明为什么要撤销这条考勤' : '说明为什么要改这条考勤'
            });

            var form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {anchor: '100%', labelWidth: 100, msgTarget: 'under'},
                    items: items
                }),
                win = Ext.create('Ext.window.Window', {
                    title: isRevoke ? '撤销考勤' : '更正考勤',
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
                        text: isRevoke ? '确认撤销' : '保存更正',
                        handler: function (button) {
                            submitAudit(win, button, form, record, mode);
                        }
                    }]
                });

            win.show();
        }

        function submitAudit(win, button, form, record, mode) {
            var basic = form.getForm(),
                values,
                reason,
                payload;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            reason = (values.reason || '').trim();
            if (!reason) {
                Ext.toast('请填写原因');
                return;
            }
            if (reason.length > 500) {
                Ext.toast('原因不能超过 500 字');
                return;
            }
            payload = {
                sessionId: record.get('sessionId'),
                studentId: record.get('studentId'),
                changedByTeacherId: values.changedByTeacherId,
                reason: reason
            };
            if (mode !== 'revoke') {
                payload.status = values.status;
                payload.remark = (values.remark || '').trim() || null;
            }
            button.setDisabled(true).setText(mode === 'revoke' ? '撤销中...' : '保存中...');
            Hui.util.Api.request({
                url: mode === 'revoke'
                    ? 'admin/school/teaching-operation/attendance/revoke'
                    : 'admin/school/teaching-operation/attendance/correct',
                method: 'POST',
                data: payload
            }).then(function () {
                Ext.toast(mode === 'revoke' ? '考勤已撤销' : '考勤已更正');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText(mode === 'revoke' ? '确认撤销' : '保存更正');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        function openChanges(record) {
            var sessionId = record ? record.get('sessionId') : (S_Session.getValue() || ''),
                studentId = record ? record.get('studentId') : '',
                store,
                win;

            if (!sessionId) {
                Ext.toast('请先选择一个课次，再查看这个课次的变更记录');
                return;
            }
            store = Ext.create('Ext.data.JsonStore', {
                pageSize: 20,
                fields: ['changedAt', 'studentName', 'studentNo', 'action', 'oldStatus', 'newStatus',
                    'reason', 'changedByTeacherName'],
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl('admin/school/teaching-operation/attendance/changes'),
                    extraParams: studentId ? {sessionId: sessionId, studentId: studentId} : {sessionId: sessionId},
                    pageParam: 'pageIndex',
                    startParam: null,
                    limitParam: 'pageSize',
                    sortParam: null,
                    directionParam: null,
                    reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
                }
            });
            win = Ext.create('Ext.window.Window', {
                title: record ? plainStudent(record) + '的变更记录' : '本课次变更记录',
                width: 780,
                height: 440,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [{
                    xtype: 'grid',
                    cls: 'hui-erp-grid',
                    border: false,
                    sortableColumns: false,
                    store: store,
                    viewConfig: {
                        deferEmptyText: false,
                        emptyText: '<div class="hui-grid-empty">' +
                            (record ? '这条考勤还没有变更记录。' : '这个课次还没有变更记录。') + '</div>'
                    },
                    columns: [{
                        text: '时间', dataIndex: 'changedAt', width: 140, renderer: fmtDateTime
                    }, {
                        text: '学生', dataIndex: 'studentName', width: 140,
                        renderer: function (value, meta, row) {
                            var name = value || '',
                                no = row.get('studentNo');

                            if (name && no) {
                                return Ext.String.htmlEncode(name + '（' + no + '）');
                            }
                            return Ext.String.htmlEncode(name || '学生未返回姓名');
                        }
                    }, {
                        text: '动作', dataIndex: 'action', width: 70,
                        renderer: function (value) {
                            if (value === 'CORRECT') {
                                return '更正';
                            }
                            if (value === 'REVOKE') {
                                return '撤销';
                            }
                            return Ext.String.htmlEncode(value || '—');
                        }
                    }, {
                        text: '状态', width: 140,
                        renderer: function (value, meta, row) {
                            return statusText(row.get('oldStatus')) + ' → ' + statusText(row.get('newStatus'));
                        }
                    }, {
                        text: '原因', dataIndex: 'reason', flex: 1,
                        renderer: Hui.util.GridCrud.qtipOf(remarkText)
                    }, {
                        text: '操作教师', dataIndex: 'changedByTeacherName', width: 120,
                        renderer: function (value) {
                            return Ext.String.htmlEncode(value || '教师未返回姓名');
                        }
                    }],
                    bbar: {xtype: 'hui-paging'}
                }]
            });
            win.show();
            store.loadPage(1);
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

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'correct') {
                openAudit(record, 'correct');
            } else if (target.getAttribute('data-act') === 'revoke') {
                openAudit(record, 'revoke');
            } else if (target.getAttribute('data-act') === 'changes') {
                openChanges(record);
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
                    openEditor();
                }
            }),
            changesBtn = Ext.create('Ext.button.Button', {
                text: '本课次变更记录',
                disabled: !S_Session.getValue(),
                tooltip: '先在上面选择一个课次',
                handler: function () {
                    openChanges(null);
                }
            });

        S_Session.on('change', function (combo, value) {
            changesBtn.setDisabled(!value);
        });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Session, S_Student, S_Status, searchBtn, resetBtn, changesBtn]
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
