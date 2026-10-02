Ext.define('Hui.view.school.AcademicChange', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-academic-change',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.util.UserNames',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 学籍异动：菜单 component 由 Core 036 定为 school/AcademicChange（不在 school/student 子目录下）。
    // School 域唯一带状态机与快照并发的接口：申请只是把学生当时的 学籍状态/行政班/学籍版本 拍成快照待审，
    // 批准才真正改档案；所以列表查询把"学校"当硬前置（服务端 SchoolId 非空 Guid + 判空 403）。
    // 异动类型/决定/生命周期状态的取值域直接取自服务源码的 switch 与判断，不是页面臆造；
    // 中文名沿用 Core 036 动作描述「审核休学、复学、退学与转班转专业申请」的措辞。
    // 撤销只有申请人本人可撤（服务端按 CreatedBy 判），页面无当前用户 ID 可对照，只能透出服务端文案。
    initComponent: function () {
        var me = this,
            schoolCandidates = [],
            classMap = {},
            classRows = [],
            studentMap = {},
            studentsBySchool = {};

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        function unknownText(label) {
            return '<span class="hui-cell-sub">（' + label + '）</span>';
        }

        function dashText(value) {
            return value ? Ext.String.htmlEncode(value) : unknownText('未填写');
        }

        function userText(value) {
            return value ? Ext.String.htmlEncode(Hui.util.UserNames.text(value)) : unknownText('未处理');
        }

        function timeText(value) {
            // DateTime 走带偏移的 ISO，交浏览器按本地时区显示；异动日期字段不在本域，无 DateOnly
            return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i:s') : '—';
        }

        var CHANGE_TYPES = {
            SUSPEND: '休学',
            RESUME: '复学',
            WITHDRAW: '退学',
            TRANSFER: '转班/转专业'
        };

        var CHANGE_STATUS = {
            PENDING: {text: '待审核', cls: 'hui-tag-off'},
            APPROVED: {text: '已通过', cls: 'hui-tag-ok'},
            REJECTED: {text: '已驳回', cls: 'hui-tag-off'},
            CANCELLED: {text: '已撤销', cls: 'hui-tag-off'}
        };

        function changeTypeText(value) {
            return Ext.String.htmlEncode(CHANGE_TYPES[value] || '—') +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(value || '') + '</span>';
        }

        function studentText(value) {
            var student = studentMap[value];

            return student ? Ext.String.htmlEncode(student.name + '（' + student.studentNo + '）') : unknownText('未知学生');
        }

        function classText(value) {
            return classMap[value] ? Ext.String.htmlEncode(classMap[value]) : unknownText('未知行政班');
        }

        // 学籍状态与行政班的变化都成对显示，审核时一眼看出这张单子会把人改成什么
        function statusChangeText(value, meta, record) {
            return Ext.String.htmlEncode(record.get('oldStatus')) + ' → ' +
                Ext.String.htmlEncode(record.get('newStatus'));
        }

        function classChangeText(value, meta, record) {
            if (!record.get('newClassId')) {
                return '<span class="hui-cell-sub">（不换班）</span>';
            }
            return classText(record.get('oldClassId')) + ' → ' + classText(record.get('newClassId'));
        }

        //#region 查询控件
        var S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '请选择学校'}]},
                value: ''
            }),
            S_Student = Ext.create('Ext.form.field.ComboBox', {
                width: 200,
                editable: true,
                forceSelection: true,
                anyMatch: true,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学生'}]},
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'PENDING', text: '待审核'},
                        {value: 'APPROVED', text: '已通过'}, {value: 'REJECTED', text: '已驳回'},
                        {value: 'CANCELLED', text: '已撤销'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                studentId: S_Student.getValue() || '',
                status: S_Status.getValue() || ''
            };
        }

        function schoolOptions() {
            var list = [];

            Ext.each(schoolCandidates, function (item) {
                if (item.value) {
                    list.push(item);
                }
            });
            return list;
        }

        // 目标班只列启用的：Core 的 GetTargetClassAsync 对停用班级直接 403
        function classOptions(schoolId) {
            var list = [];

            Ext.each(classRows, function (item) {
                if (item.schoolId === schoolId && item.enabled) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        function studentOptions(schoolId, enabledOnly) {
            var list = [];

            Ext.each(studentsBySchool[schoolId] || [], function (item) {
                if (!enabledOnly || item.enabled) {
                    list.push({value: item.id, text: item.name + '（' + item.studentNo + ' · ' + item.status + '）'});
                }
            });
            return list;
        }

        // 学生候选与姓名回显都按学校取（异动列表本就要求先选学校）
        function fetchStudents(schoolId) {
            if (!schoolId) {
                return Promise.resolve([]);
            }
            if (studentsBySchool[schoolId]) {
                return Promise.resolve(studentsBySchool[schoolId]);
            }
            return Hui.util.Api.request({
                url: 'admin/school/people/students?schoolId=' + schoolId + '&pageSize=500&pageIndex=1'
            }).then(function (page) {
                var items = (page && page.items) || [];

                studentsBySchool[schoolId] = items;
                Ext.each(items, function (item) {
                    studentMap[item.id] = item;
                });
                return items;
            }, function () {
                // 学生名单拉不到只影响候选与回显，异动单照常查
                return [];
            });
        }

        S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            S_Student.setValue('');
            S_Student.getStore().loadData([{value: '', text: '全部学生'}]);
            fetchStudents(schoolId).then(function () {
                S_Student.getStore().loadData([{value: '', text: '全部学生'}].concat(studentOptions(schoolId, false)));
            });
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
            pageSize: 20,
            fields: ['id', 'schoolId', 'studentId', 'changeType', 'oldStatus', 'newStatus', 'oldClassId',
                'newClassId', 'reason', 'status', 'revision', 'createdBy', 'createdAt', 'reviewedBy',
                'reviewedAt', 'reviewComment'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/student/academic-changes'),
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
                    var schoolId = GetSearch().schoolId;

                    if (!successful) {
                        showLoadError(Hui.util.Api.buildError(operation.getResponse()));
                        return;
                    }
                    hideLoadError();
                    // 结果里的学生可能不在候选学校名单（异动是历史快照），补一次取数再刷新列
                    fetchStudents(schoolId).then(function () {
                        m_grid.getView().refresh();
                    });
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
                emptyText: '请先选择学校后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '学生',
                dataIndex: 'studentId',
                width: 150,
                renderer: studentText
            }, {
                text: '异动类型',
                dataIndex: 'changeType',
                width: 130,
                renderer: changeTypeText
            }, {
                text: '学籍变化',
                dataIndex: 'oldStatus',
                width: 130,
                renderer: statusChangeText
            }, {
                text: '行政班变化',
                dataIndex: 'oldClassId',
                width: 200,
                renderer: classChangeText
            }, {
                text: '异动原因',
                dataIndex: 'reason',
                width: 240,
                renderer: function (value) {
                    return Ext.String.htmlEncode(value || '');
                }
            }, {
                text: '单据状态',
                dataIndex: 'status',
                width: 90,
                renderer: function (value) {
                    var item = CHANGE_STATUS[value] || {text: value, cls: 'hui-tag-off'};

                    return '<span class="hui-tag ' + item.cls + '">' + Ext.String.htmlEncode(item.text) + '</span>';
                }
            }, {
                text: '版本',
                dataIndex: 'revision',
                width: 60,
                align: 'center'
            }, {
                text: '申请人',
                dataIndex: 'createdBy',
                width: 90,
                renderer: userText
            }, {
                text: '申请时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: timeText
            }, {
                text: '审核人',
                dataIndex: 'reviewedBy',
                width: 90,
                renderer: userText
            }, {
                text: '审核意见',
                dataIndex: 'reviewComment',
                width: 160,
                renderer: dashText
            }, {
                text: '操作', width: 160, menuDisabled: true,
                renderer: function (value, meta, record) {
                    if (record.get('status') !== 'PENDING') {
                        return '<a class="hui-link" data-act="detail">详情</a>';
                    }
                    return '<a class="hui-link" data-act="review">审核</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="cancel">撤销</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="detail">详情</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 各种方法
        function Search() {
            if (!S_School.getValue()) {
                Ext.toast('学校ID不能为空。');
                return;
            }
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_School.setValue('');
            S_Student.setValue('');
            S_Status.reset();
            S_Student.getStore().loadData([{value: '', text: '全部学生'}]);
            // 兄弟页 Reset 末尾会 Search，本页不能：学校是硬条件，清空后直接查只会撞服务端 403，改成退回空态
            m_store.removeAll();
        }

        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/classes?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                classRows = (results[1] && results[1].items) || [];
                schoolCandidates = [{value: '', text: '请选择学校'}];
                Ext.each(schools, function (item) {
                    schoolCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                });
                S_School.getStore().loadData(schoolCandidates);

                classMap = {};
                Ext.each(classRows, function (item) {
                    classMap[item.id] = item.name;
                });
                Hui.util.UserNames.load(function () {
                    m_grid.getView().refresh();
                });
            }, function () {
                // 候选拉不到只影响回显与下拉，异动单本身照常浏览
            });
        }

        // 单头只读区：详情窗与审核窗共用，字段口径一致
        function snapshotItems() {
            return [{
                name: 'student',
                fieldLabel: '学生',
                xtype: 'displayfield'
            }, {
                name: 'changeType',
                fieldLabel: '异动类型',
                xtype: 'displayfield'
            }, {
                name: 'statusChange',
                fieldLabel: '学籍变化',
                xtype: 'displayfield'
            }, {
                name: 'classChange',
                fieldLabel: '行政班变化',
                xtype: 'displayfield'
            }, {
                name: 'reason',
                fieldLabel: '异动原因',
                xtype: 'displayfield'
            }, {
                name: 'status',
                fieldLabel: '单据状态',
                xtype: 'displayfield'
            }, {
                name: 'revision',
                fieldLabel: '版本',
                xtype: 'displayfield'
            }, {
                name: 'createdBy',
                fieldLabel: '申请人',
                xtype: 'displayfield'
            }, {
                name: 'createdAt',
                fieldLabel: '申请时间',
                xtype: 'displayfield'
            }, {
                name: 'reviewedBy',
                fieldLabel: '审核人',
                xtype: 'displayfield'
            }, {
                name: 'reviewedAt',
                fieldLabel: '审核时间',
                xtype: 'displayfield'
            }, {
                name: 'reviewComment',
                fieldLabel: '审核意见',
                xtype: 'displayfield'
            }];
        }

        function fillSnapshot(form, row) {
            var classChange = row.newClassId
                ? (classMap[row.oldClassId] || row.oldClassId) + ' → ' + (classMap[row.newClassId] || row.newClassId)
                : '（不换班）';

            // displayfield 走 setRawValue，原因/意见是申请人自由文本，必须转义后再塞
            form.getForm().setValues({
                student: Ext.String.htmlEncode(row.student),
                changeType: Ext.String.htmlEncode((CHANGE_TYPES[row.changeType] || '—') + '（' + row.changeType + '）'),
                statusChange: Ext.String.htmlEncode(row.oldStatus + ' → ' + row.newStatus),
                classChange: Ext.String.htmlEncode(classChange),
                reason: Ext.String.htmlEncode(row.reason || ''),
                status: Ext.String.htmlEncode((CHANGE_STATUS[row.status] || {text: row.status}).text + '（' + row.status + '）'),
                revision: String(row.revision),
                createdBy: Ext.String.htmlEncode(Hui.util.UserNames.text(row.createdBy)),
                createdAt: timeText(row.createdAt),
                reviewedBy: row.reviewedBy ? Ext.String.htmlEncode(Hui.util.UserNames.text(row.reviewedBy)) : '—',
                reviewedAt: timeText(row.reviewedAt),
                reviewComment: Ext.String.htmlEncode(row.reviewComment || '') || '—'
            });
        }

        function openDetail(record) {
            var win;

            // 本页有单条详情端点（异动的审核依据要按快照看，不能只信列表投影）
            Hui.util.Api.request({
                url: 'admin/school/student/academic-changes/' + record.get('id') +
                    '?schoolId=' + record.get('schoolId')
            }).then(function (row) {
                var form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {labelWidth: 90, msgTarget: 'under'},
                    items: snapshotItems()
                });

                row.student = studentTextRaw(row.studentId);
                fillSnapshot(form, row);
                win = Ext.create('Ext.window.Window', {
                    title: '异动详情',
                    width: 560,
                    modal: true,
                    constrain: true,
                    layout: 'fit',
                    items: [form],
                    buttons: [{
                        text: '关闭',
                        handler: function () {
                            win.close();
                        }
                    }]
                });
                win.show();
            }).catch(function (error) {
                Ext.toast(error.title || '加载失败 (' + error.status + ')');
            });
        }

        function studentTextRaw(studentId) {
            var student = studentMap[studentId];

            return student ? student.name + '（' + student.studentNo + '）' : studentId;
        }

        function openApply() {
            var form = Ext.create({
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
                    store: {fields: ['value', 'text'], data: schoolOptions()}
                }, {
                    name: 'studentId',
                    fieldLabel: '异动学生',
                    xtype: 'combo',
                    editable: true,
                    forceSelection: true,
                    anyMatch: true,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择异动学生',
                    emptyText: '请先选择学校',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'changeType',
                    fieldLabel: '异动类型',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择异动类型',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: 'SUSPEND', text: '休学（SUSPEND）'}, {value: 'RESUME', text: '复学（RESUME）'},
                            {value: 'WITHDRAW', text: '退学（WITHDRAW）'}, {value: 'TRANSFER', text: '转班/转专业（TRANSFER）'}]
                    }
                }, {
                    name: 'newClassId',
                    fieldLabel: '目标行政班',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    disabled: true,
                    blankText: '请选择目标行政班',
                    emptyText: '仅"转班/转专业"需要填写',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'reason',
                    fieldLabel: '异动原因',
                    xtype: 'textarea',
                    anchor: '100%',
                    height: 90,
                    allowBlank: false,
                    maxLength: 1000,
                    emptyText: '写明事由与依据，审核人据此判断（服务端只 trim，不转大写）'
                }]
            });

            var school = form.down('[name=schoolId]'),
                student = form.down('[name=studentId]'),
                changeType = form.down('[name=changeType]'),
                clazz = form.down('[name=newClassId]'),
                win;

            // 目标行政班只在转班/转专业时可用：Core 对另外三种类型给了两条不同的 403
            function syncClassField() {
                if (changeType.getValue() === 'TRANSFER') {
                    clazz.setDisabled(false);
                    clazz.allowBlank = false;
                    clazz.getStore().loadData(classOptions(school.getValue()));
                } else {
                    clazz.setValue(null);
                    clazz.setDisabled(true);
                    clazz.allowBlank = true;
                }
            }

            changeType.on('select', syncClassField);

            school.on('select', function (combo, selected) {
                var schoolId = selected[0].get('value');

                clazz.setValue(null);
                student.setValue(null);
                clazz.getStore().loadData([]);
                student.getStore().loadData([]);
                fetchStudents(schoolId).then(function () {
                    // 只有启用的学生能立单（服务端同样按 Enabled 取人）
                    student.getStore().loadData(studentOptions(schoolId, true));
                });
                syncClassField();
            });

            win = Ext.create('Ext.window.Window', {
                title: '新增学籍异动申请',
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
                    text: '提交申请',
                    handler: function (button) {
                        SaveApply(win, form, button);
                    }
                }]
            });

            if (S_School.getValue()) {
                school.setValue(S_School.getValue());
                student.getStore().loadData(studentOptions(S_School.getValue(), true));
            }
            win.show();
        }

        function SaveApply(win, form, button) {
            var basic = form.getForm(),
                values;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            values.newClassId = values.changeType === 'TRANSFER' ? values.newClassId : null;
            button.setDisabled(true).setText('提交中...');

            Hui.util.Api.request({
                url: 'admin/school/student/academic-changes',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('异动申请已提交，等待审核');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('提交申请');
                Ext.toast(error.title || '提交失败 (' + error.status + ')');
            });
        }

        function openReview(record) {
            var row = Ext.apply({}, record.data),
                form;

            row.student = studentTextRaw(row.studentId);
            form = Ext.create({
                xtype: 'form',
                bodyPadding: 16,
                defaults: {labelWidth: 100, msgTarget: 'under'},
                items: snapshotItems().concat([{
                    xtype: 'displayfield',
                    fieldLabel: '并发凭证',
                    value: 'expectedRevision = ' + row.revision + '（服务端按版本条件更新，冲突即失败）'
                }, {
                    fieldLabel: '审核决定',
                    name: 'decision',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择通过或驳回',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: 'APPROVE', text: '通过（APPROVE）'}, {value: 'REJECT', text: '驳回（REJECT）'}]
                    }
                }, {
                    fieldLabel: '审核意见',
                    name: 'comment',
                    xtype: 'textarea',
                    anchor: '100%',
                    height: 80,
                    maxLength: 1000,
                    emptyText: '通过可留空；驳回必须写明理由（服务端同一句 403 覆盖三种非法入参）'
                }])
            });

            var decision = form.down('[name=decision]'),
                commentField = form.down('[name=comment]'),
                win;

            // 驳回须填理由是 Core 的硬条件，页面对称地把必填开关跟着决定走
            decision.on('select', function (combo, selected) {
                var isReject = selected[0].get('value') === 'REJECT';

                commentField.allowBlank = !isReject;
                if (isReject) {
                    commentField.blankText = '驳回必须填写理由。';
                }
            });

            win = Ext.create('Ext.window.Window', {
                title: '审核学籍异动 · ' + (CHANGE_TYPES[row.changeType] || row.changeType),
                width: 580,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '提交审核',
                    handler: function (button) {
                        SubmitReview(win, record, form, button);
                    }
                }]
            });
            fillSnapshot(form, row);
            win.show();
        }

        function SubmitReview(win, record, form, button) {
            var basic = form.getForm(),
                values;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            button.setDisabled(true).setText('提交中...');

            Hui.util.Api.request({
                url: 'admin/school/student/academic-changes/' + record.get('id') + '/review',
                method: 'POST',
                data: {
                    schoolId: record.get('schoolId'),
                    commandId: newGuid(),
                    expectedRevision: record.get('revision'),
                    decision: values.decision,
                    comment: values.comment ? values.comment.trim() : null
                }
            }).then(function () {
                Ext.toast(values.decision === 'APPROVE' ? '已通过，学籍已按快照更新' : '已驳回');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('提交审核');
                Ext.toast(error.title || '审核失败 (' + error.status + ')');
            });
        }

        function CancelApply(record) {
            Ext.Msg.confirm('撤销异动申请',
                '确定撤销这张「' + Ext.String.htmlEncode(CHANGE_TYPES[record.get('changeType')] || record.get('changeType')) +
                '」申请？撤销后单据作废、不改变学籍，需重新申请。只有申请人本人可撤销。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/student/academic-changes/' + record.get('id') + '/cancel',
                        method: 'POST',
                        data: {schoolId: record.get('schoolId'), expectedRevision: record.get('revision')}
                    }).then(function () {
                        Ext.toast('已撤销');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '撤销失败 (' + error.status + ')');
                    });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'detail') {
                openDetail(record);
            } else if (target.getAttribute('data-act') === 'review') {
                openReview(record);
            } else {
                CancelApply(record);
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
                text: '新增异动申请',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: openApply
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_School, S_Student, S_Status, searchBtn, resetBtn]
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
                    text: '申请只生成待审核单，通过审核才改学籍；休学·复学·退学·转班四类之外的组合与当前学籍冲突都会被服务端拒。'
                }]
            }]
        }];

        me.callParent(arguments);

        me.on('afterrender', loadSources, me, { single: true });
    }
});
