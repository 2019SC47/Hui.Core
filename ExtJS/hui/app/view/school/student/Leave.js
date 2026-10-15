Ext.define('Hui.view.school.student.Leave', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-student-leave',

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

    // 学生请假支持申请、审核、审批历史与待审批作废；查询按学校、学生和状态分页。
    // 审核通过会同步区间内相关课次的考勤状态；已批准、已驳回和已作废均不可重新审核。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            studentMap = {},
            studentRows = [],
            teacherRows = [],
            statusOptions = [{value: '', text: '全部状态'}, {value: 'PENDING', text: '待审批 PENDING'},
                {value: 'APPROVED', text: '已批准 APPROVED'}, {value: 'REJECTED', text: '已驳回 REJECTED'},
                {value: 'CANCELLED', text: '已作废 CANCELLED'}],
            statusMap = {PENDING: '待审批', APPROVED: '已批准', REJECTED: '已驳回', CANCELLED: '已作废'};

        function unknownText(label) {
            return '<span class="hui-cell-sub">（' + label + '）</span>';
        }

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : unknownText('未知学校');
        }

        function studentText(value) {
            return studentMap[value] ? Ext.String.htmlEncode(studentMap[value]) : unknownText('未知学生');
        }

        function statusText(value) {
            return statusMap[value] ? Ext.String.htmlEncode(statusMap[value]) +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>'
                : Ext.String.htmlEncode(String(value));
        }


        // DateOnly 原样显字符串：转成 Date 再打印会因时区挪一天
        function dateText(value) {
            return value ? Ext.String.htmlEncode(String(value).slice(0, 10)) : '—';
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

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
            S_Student = Ext.create('Ext.form.field.ComboBox', {
                width: 190,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学生'}]},
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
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
                studentId: S_Student.getValue() || '',
                status: S_Status.getValue() || ''
            };
        }
        //#endregion


        //#region 候选构造
        function studentOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(studentRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.studentNo + '）'});
                }
            });
            return list;
        }

        // 审批教师服务端只校验存在且属于该单学校，不查启用，所以候选不过滤 Enabled。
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

        // 查询条里学校只用来收窄学生候选，两者各自都是服务端的真条件
        S_School.on('select', function (combo, selected) {
            reseed(S_Student, studentOptions(selected[0].get('value'), '全部学生'), S_Student.getValue());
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
            fields: ['id', 'schoolId', 'studentId', 'leaveType', 'startDate', 'endDate', 'reason', 'status',
                'appliedAt', 'reviewedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/teaching-operation/leaves'),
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

        // 待审批可审核或作废；已批准、已驳回可查看审批历史。
        function actionText(value, meta, record) {
            var status = record.get('status');

            if (status === 'PENDING') {
                return '<a class="hui-link" data-act="review">审核</a><span class="hui-col-sep">|</span>' +
                    '<a class="hui-link" data-act="cancel">作废</a>';
            }
            if (status === 'APPROVED' || status === 'REJECTED') {
                return '<a class="hui-link" data-act="approvals">审批历史</a>';
            }
            return '<span class="hui-cell-sub">已定局</span>';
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
                text: '学生',
                dataIndex: 'studentId',
                width: 150,
                renderer: studentText
            }, {
                text: '请假类型',
                dataIndex: 'leaveType',
                width: 100,
                renderer: textOrDash
            }, {
                text: '开始日期',
                dataIndex: 'startDate',
                width: 100,
                renderer: dateText
            }, {
                text: '结束日期',
                dataIndex: 'endDate',
                width: 100,
                renderer: dateText
            }, {
                text: '原因',
                dataIndex: 'reason',
                width: 200,
                renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 130,
                renderer: statusText
            }, {
                text: '申请时间',
                dataIndex: 'appliedAt',
                width: 125,
                renderer: timeText
            }, {
                text: '审核时间',
                dataIndex: 'reviewedAt',
                width: 125,
                renderer: timeText
            }, {
                text: '操作', width: 110, menuDisabled: true,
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
            // 学生候选不限学校时常驻全量，重取一次保证与查询条一致
            reseed(S_Student, studentOptions('', '全部学生'), '');
            S_Student.setValue('');
            Search();
        }

        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/students?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/teachers?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                studentRows = (results[1] && results[1].items) || [];
                teacherRows = (results[2] && results[2].items) || [];

                schoolMap = {};
                schoolCandidates = [{value: '', text: '全部学校'}];
                Ext.each(schools, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    schoolMap[item.id] = text;
                    schoolCandidates.push({value: item.id, text: text});
                });
                S_School.getStore().loadData(schoolCandidates);

                studentMap = {};
                Ext.each(studentRows, function (item) {
                    studentMap[item.id] = item.name + '（' + item.studentNo + '）';
                });
                S_Student.getStore().loadData(studentOptions('', '全部学生'));
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，请假照常浏览
            });
        }

        // 新建申请：管理端可替学生申报（POST leaves 是集合根，没有 save 也没有编辑端点）
        function openCreateDialog() {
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
                        name: 'studentId',
                        fieldLabel: '学生',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择学生（限本校）',
                        store: {fields: ['value', 'text'], data: []}
                    }, {
                        name: 'leaveType',
                        fieldLabel: '请假类型',
                        xtype: 'textfield',
                        maxLength: 30,
                        allowBlank: false,
                        blankText: '请假类型必填',
                        value: 'PERSONAL',
                        emptyText: '如 PERSONAL（事假）、SICK（病假）'
                    }, {
                        name: 'startDate',
                        fieldLabel: '开始日期',
                        xtype: 'datefield',
                        format: 'Y-m-d',
                        allowBlank: false,
                        blankText: '开始日期必填（yyyy-MM-dd）'
                    }, {
                        name: 'endDate',
                        fieldLabel: '结束日期',
                        xtype: 'datefield',
                        format: 'Y-m-d',
                        allowBlank: false,
                        blankText: '结束日期必填（yyyy-MM-dd）'
                    }, {
                        name: 'reason',
                        fieldLabel: '请假原因',
                        xtype: 'textarea',
                        maxLength: 1000,
                        allowBlank: false,
                        blankText: '请假原因必填',
                        height: 70
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        value: '新建后固定为"待审批"。同一学生与重叠区间内已有待审批单时服务端会拒；' +
                            '申请提交后不能修改也没有删除入口，待审批的单只能在行内作废。'
                    }]
                }),
                school = form.down('[name=schoolId]'),
                student = form.down('[name=studentId]'),
                presetSchoolId = S_School.getValue() || '',
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));
            school.on('select', function (combo, selected) {
                reseed(student, studentOptions(selected[0].get('value'), ''), '');
            });
            if (presetSchoolId) {
                school.setValue(presetSchoolId);
                reseed(student, studentOptions(presetSchoolId, ''), '');
                student.setValue(S_Student.getValue() || null);
            }

            win = Ext.create('Ext.window.Window', {
                title: '新增请假申请',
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
                    text: '提交申请',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values, startDate, endDate;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        startDate = Ext.Date.format(basic.findField('startDate').getValue(), 'Y-m-d');
                        endDate = Ext.Date.format(basic.findField('endDate').getValue(), 'Y-m-d');
                        if (endDate < startDate) {
                            Ext.toast('请假结束日期不能早于开始日期。');
                            return;
                        }
                        button.setDisabled(true).setText('提交中...');

                        Hui.util.Api.request({
                            url: 'admin/school/teaching-operation/leaves',
                            method: 'POST',
                            data: {
                                schoolId: values.schoolId,
                                studentId: values.studentId,
                                leaveType: values.leaveType,
                                startDate: startDate,
                                endDate: endDate,
                                reason: values.reason
                            }
                        }).then(function () {
                            Ext.toast('申请已提交，等待审批');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('提交申请');
                            Ext.toast(error.title || '提交失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openReviewDialog(record) {
            var header = Ext.String.htmlEncode((studentMap[record.get('studentId')] || '未知学生') +
                    ' · ' + String(record.get('leaveType')) +
                    ' · ' + String(record.get('startDate')).slice(0, 10) + ' ~ ' +
                    String(record.get('endDate')).slice(0, 10)) +
                '<br><span class="hui-cell-sub">' + Ext.String.htmlEncode(String(record.get('reason'))) + '</span>',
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
                        fieldLabel: '申请信息',
                        value: header
                    }, {
                        name: 'reviewerTeacherId',
                        fieldLabel: '审批教师',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择审批教师（限该单所属学校）',
                        store: {fields: ['value', 'text'], data: teacherOptions(record.get('schoolId'))}
                    }, {
                        name: 'approved',
                        fieldLabel: '审核决定',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择批准或驳回',
                        store: {fields: ['value', 'text'], data: [
                            {value: 'true', text: '批准 APPROVED'},
                            {value: 'false', text: '驳回 REJECTED'}]}
                    }, {
                        name: 'comment',
                        fieldLabel: '审核意见',
                        xtype: 'textarea',
                        maxLength: 500,
                        height: 60,
                        emptyText: '可空；驳回也不强制填写，写完可在行内"审批历史"查看'
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        value: '一张申请只能审一次，定局后不能撤销、不能重审；不打算审批可关闭窗口，待审批申请可在行内作废。' +
                            '批准会把该区间内学生所在教学班的未取消课次同步进考勤：没有记录的补一条“请假”，' +
                            '已有记录的状态被覆盖成请假并写固定备注（原登记教师与登记时间保留）。'
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '审核请假申请',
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
                    text: '提交审核',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values, approved;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        // 入参 Approved 是布尔且没有验证特性：不显式带值时缺失会绑成 false，等于默默驳回，所以这里一定交布尔
                        approved = values.approved === 'true';

                        button.setDisabled(true).setText('提交中...');

                        Hui.util.Api.request({
                            url: 'admin/school/teaching-operation/leaves/' + record.get('id') + '/review',
                            method: 'POST',
                            data: {
                                reviewerTeacherId: values.reviewerTeacherId,
                                approved: approved,
                                comment: values.comment || null
                            }
                        }).then(function () {
                            Ext.toast(approved ? '已批准，考勤已同步' : '已驳回');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('提交审核');
                            Ext.toast(error.title || '提交失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        // 作废只允许 PENDING 状态，不写审批留痕，也不需要回滚尚未发生的考勤联动。
        function cancelLeaveRequest(record) {
            Ext.Msg.confirm('作废请假申请',
                '确定作废 ' + studentText(record.get('studentId')) + ' 的「' +
                textOrDash(record.get('leaveType')) + ' · ' + dateText(record.get('startDate')) + ' ~ ' +
                dateText(record.get('endDate')) + '」申请？作废后不能恢复，也不能再审核。',
                function (choice) {
                    if (choice !== 'yes') {
                        Ext.toast('已作废');
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/teaching-operation/leaves/' + record.get('id') + '/cancel',
                        method: 'POST'
                    }).then(function () {
                            Ext.toast('请假结束日期不能早于开始日期。');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '作废失败 (' + error.status + ')');
                    });
                });
        }

        // 审批历史是分页端点，窗口内使用独立 Store 与分页条。
        function openApprovalsDialog(record) {
            var h_store = Ext.create('Ext.data.JsonStore', {
                    pageSize: 100,
                    fields: ['id', 'leaveRequestId', 'stepNo', 'reviewerTeacherId', 'reviewerTeacherName',
                        'decision', 'comment', 'actedAt'],
                    proxy: {
                        type: 'ajax',
                        url: Hui.util.Api.absUrl('admin/school/teaching-operation/leaves/' +
                            record.get('id') + '/approvals'),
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
                        emptyText: '该申请暂无审批记录',
                        stripeRows: true,
                        enableTextSelection: true
                    },
                    columns: [{
                        text: '步骤',
                        dataIndex: 'stepNo',
                        width: 60,
                        align: 'center'
                    }, {
                        text: '审批教师',
                        dataIndex: 'reviewerTeacherName',
                        width: 150,
                        renderer: Hui.util.GridCrud.qtipOf(textOrDash)
                    }, {
                        text: '决定',
                        dataIndex: 'decision',
                        width: 130,
                        renderer: statusText
                    }, {
                        text: '意见',
                        dataIndex: 'comment',
                        flex: 1,
                        renderer: Hui.util.GridCrud.qtipOf(textOrDash)
                    }, {
                        text: '操作时间',
                        dataIndex: 'actedAt',
                        width: 130,
                        renderer: timeText
                    }],
                    bbar: {xtype: 'hui-paging'}
                }),
                win = Ext.create('Ext.window.Window', {
                    title: '审批历史',
                    width: 640,
                    height: 300,
                    modal: true,
                    constrain: true,
                    layout: {type: 'vbox', align: 'stretch'},
                    items: [{
                        xtype: 'displayfield',
                        border: false,
                        padding: '8 12',
                        value: Ext.String.htmlEncode((studentMap[record.get('studentId')] || '未知学生') +
                            ' · ' + String(record.get('leaveType')) +
                            ' · ' + String(record.get('startDate')).slice(0, 10) + ' ~ ' +
                            String(record.get('endDate')).slice(0, 10))
                    }, h_grid],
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
            if (target.getAttribute('data-act') === 'review') {
                openReviewDialog(record);
            } else if (target.getAttribute('data-act') === 'cancel') {
                cancelLeaveRequest(record);
            } else if (target.getAttribute('data-act') === 'approvals') {
                openApprovalsDialog(record);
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
                text: '新增请假申请',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: openCreateDialog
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
                items: [addBtn]
            }]
        }];

        me.callParent(arguments);

        me.on('afterrender', loadSources, me, { single: true });
    }
});

