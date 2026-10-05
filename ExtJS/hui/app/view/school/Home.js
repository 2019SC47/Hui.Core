Ext.define('Hui.view.school.Home', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-home',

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

    // 学校首页工作台：契约源 SchoolDashboardAdminController 的 10 端点 + SchoolDashboardAdminService。
    // 首页只答"要处理什么 / 谁有风险 / 运行到哪了"，院系、教师、学生总量退到辅助表，不再堆统计卡。
    // 学校与学期是页级主控：dashboard 是全校聚合，term-operation / 预警 / 院系统计按学期口径。
    // 教学资源冲突、异常考勤、教室教师冲突、今日已完成课次 Core 暂无聚合字段，故不画，另行提需求。
    // 四个真实入口保留：院系概况行 → 院系详情、学生风险行 → 学业档案、
    // 教学运行"教学班" → 教学班窗口（行 → 教师教学档案）、行政班选择 → 行政班详情。
    initComponent: function () {
        var me = this,
            schoolCandidates = [],
            termRows = [],
            classRows = [];

        //#region 通用渲染
        function textOrDash(value) {
            return value === null || value === undefined || value === '' ? '—' : Ext.String.htmlEncode(String(value));
        }

        // 计数类整数：0 是有效值，不能当空
        function numText(value) {
            return value === null || value === undefined ? '—' : Ext.String.htmlEncode(String(value));
        }

        // 说明文案里再拼数字：此处不编码，交给单元格 renderer 统一处理
        function numRaw(value) {
            return value === null || value === undefined ? '—' : String(value);
        }

        function decimalText(value) {
            return value === null || value === undefined ? '—' : Number(value).toFixed(2);
        }

        // DateOnly 原样显字符串：转成 Date 再打印会因时区挪一天
        function dateText(value) {
            return value ? Ext.String.htmlEncode(String(value).slice(0, 10)) : '—';
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function cardHtml(label, value, sub) {
            return '<div class="hui-stat-card"><div class="hui-stat-card__label">' + Ext.String.htmlEncode(label) +
                '</div><div class="hui-stat-card__value">' + Ext.String.htmlEncode(value) + '</div>' +
                (sub ? '<div class="hui-stat-card__sub">' + Ext.String.htmlEncode(sub) + '</div>' : '') + '</div>';
        }

        function cardsHtml(cards) {
            return '<div class="hui-stat-grid">' + cards.join('') + '</div>';
        }

        function headHtml(title, desc) {
            return '<div class="hui-page-head"><div class="hui-page-title">' + Ext.String.htmlEncode(title) + '</div>' +
                '<div class="hui-page-desc">' + Ext.String.htmlEncode(desc) + '</div></div>';
        }

        function stateHtml(text) {
            return '<div class="hui-state-text" style="padding:12px">' + Ext.String.htmlEncode(text) + '</div>';
        }
        //#endregion

        //#region 控件与请求
        function comboOf(config) {
            return Ext.create('Ext.form.field.ComboBox', Ext.apply({
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部'}]},
                value: ''
            }, config));
        }

        // 换学校后原选中值可能已不属于新候选：还在列表里就留着，不在才清
        function reseed(combo, list) {
            var store = combo.getStore(),
                current = combo.getValue();

            store.loadData(list);
            if (current && !store.findRecord('value', current)) {
                current = '';
            }
            // 空串是假值，Ext 换 store 后不会重算显示，会残留旧候选文案，必须清空重设触发一次
            combo.clearValue();
            combo.setValue(current);
        }

        // 空值不拼进查询串：Core 的可空参数收到空串会走模型绑定失败而不是 null
        function queryOf(params) {
            var parts = [];

            Ext.iterate(params, function (key, value) {
                if (value !== '' && value !== null && value !== undefined) {
                    parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
                }
            });
            return parts.join('&');
        }

        function scopedParams() {
            var params = {schoolId: H_School.getValue() || ''};

            if (H_Term.getValue()) {
                params.termId = H_Term.getValue();
            }
            return params;
        }

        function activeSchoolId() {
            return H_School.getValue() || '';
        }
        //#endregion

        //#region 数据加载失败提示
        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            origin: me,
            margin: '0 8 10 8',
            listeners: {
                element: 'el',
                click: function (event, target) {
                    if (target && target.getAttribute('data-action') === 'retry') {
                        event.preventDefault();
                        reloadAll();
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

        //#region 页级主控（学校 / 学期 / 行政班）
        var H_School = comboOf({width: 220, emptyText: '请选择学校'}),
            H_Term = comboOf({width: 220, emptyText: '当前学期（默认）'}),
            H_ClassPick = comboOf({width: 230, emptyText: '行政班情况：选择查看'});

        H_School.on('select', function (combo, selected) {
            loadSchoolScoped(selected[0].get('value'));
        });
        H_Term.on('select', function () {
            reloadAll();
        });
        // 行政班只读详情挂不到教学运行或院系行上，只能给一个独立选择入口
        H_ClassPick.on('select', function (combo, selected) {
            openClassDetail(selected[0].get('value'));
            combo.setValue('');
        });
        //#endregion

        //#region 列表 store
        function listStore(url, fields, paramsFn) {
            return Ext.create('Ext.data.JsonStore', {
                fields: fields,
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl(url),
                    pageParam: null,
                    startParam: null,
                    limitParam: null,
                    sortParam: null,
                    directionParam: null,
                    groupParam: null,
                    noCache: true,
                    reader: {type: 'json', rootProperty: 'data'}
                },
                listeners: {
                    beforeload: function (store) {
                        store.proxy.extraParams = paramsFn();
                    },
                    load: function (store, records, successful, operation) {
                        if (successful) {
                            hideLoadError();
                            return;
                        }
                        showLoadError(Hui.util.Api.buildError(operation.getResponse()));
                    }
                }
            });
        }

        var deptStore = listStore('admin/school/dashboard/departments',
            ['departmentId', 'departmentCode', 'departmentName', 'majorCount', 'teacherCount', 'studentCount',
                'courseCount', 'teachingClassCount'], scopedParams);

        var warnStore = listStore('admin/school/dashboard/student-warnings',
            ['studentId', 'studentNo', 'studentName', 'departmentName', 'majorName', 'className', 'absenceCount',
                'failedCourseCount', 'reasons'], function () {
                var params = scopedParams();

                params.absenceThreshold = H_Absence.getValue() || '';
                params.failedCourseThreshold = H_Failed.getValue() || '';
                return params;
            });

        var tcStore = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['teachingClassId', 'termId', 'termName', 'departmentId', 'departmentName', 'teachingClassCode',
                'teachingClassName', 'courseCode', 'courseName', 'teacherId', 'teacherName', 'capacity',
                'studentCount', 'sessionCount', 'examCount', 'gradeRecordedCount', 'status'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/dashboard/term-teaching-classes'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
            },
            listeners: {
                beforeload: function (store) {
                    store.proxy.extraParams = scopedParams();
                },
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation.getResponse()));
                }
            }
        });
        //#endregion

        //#region 工作台指标（待处理 + 今日课次）
        var dashCmp = Ext.create('Ext.Component', {html: stateHtml('加载中…')});

        function renderDashboard(dto) {
            return headHtml(dto.schoolName, '当前学期：' + (dto.currentTermName || '未设置')) +
                cardsHtml([
                    cardHtml('请假待审', numText(dto.pendingLeaveCount)),
                    cardHtml('成绩待提交', numText(dto.draftGradeCount)),
                    cardHtml('成绩待发布', numText(dto.submittedGradeCount)),
                    cardHtml('临近考试', numText(dto.upcomingExamCount)),
                    cardHtml('今日课次', numText(dto.todaySessionCount))
                ]);
        }

        function loadDashboard() {
            if (!activeSchoolId()) {
                dashCmp.setHtml(stateHtml('请先选择学校。'));
                return;
            }
            Hui.util.Api.request({url: 'admin/school/dashboard?' + queryOf({schoolId: activeSchoolId()})})
                .then(function (dto) {
                    hideLoadError();
                    dashCmp.setHtml(renderDashboard(dto));
                }, function (error) {
                    dashCmp.setHtml(stateHtml('工作台指标加载失败'));
                    showLoadError(error);
                });
        }
        //#endregion

        //#region 学生风险
        var H_Absence = Ext.create('Ext.form.field.Number', {width: 130, emptyText: '缺勤阈值（默认 3）',
                minValue: 1, maxValue: 100, allowDecimals: false}),
            H_Failed = Ext.create('Ext.form.field.Number', {width: 150, emptyText: '不及格阈值（默认 2）',
                minValue: 1, maxValue: 100, allowDecimals: false});

        var warnHeadCmp = Ext.create('Ext.Component', {html: headHtml('学生风险', '加载中…')});

        warnStore.on('load', function (store, records, successful) {
            if (successful) {
                warnHeadCmp.setHtml(headHtml('学生风险', '共 ' + records.length + ' 人触发预警阈值，点行查看学业档案'));
            }
        });

        function reasonsText(value) {
            return value && value.length ? Ext.String.htmlEncode(value.join('；')) : '—';
        }

        var warnGrid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'school_home_warning_grid'}],
            store: warnStore,
            viewConfig: {emptyText: '暂无预警学生', stripeRows: true, enableTextSelection: true},
            columns: [{text: '学号', dataIndex: 'studentNo', width: 110, renderer: textOrDash}, {
                text: '姓名', dataIndex: 'studentName', width: 100, renderer: textOrDash
            }, {text: '院系', dataIndex: 'departmentName', width: 150, renderer: textOrDash}, {
                text: '专业', dataIndex: 'majorName', width: 150, renderer: textOrDash
            }, {text: '行政班', dataIndex: 'className', width: 140, renderer: textOrDash}, {
                text: '缺勤次数', dataIndex: 'absenceCount', width: 90
            }, {text: '不及格课程', dataIndex: 'failedCourseCount', width: 100}, {
                text: '预警原因', dataIndex: 'reasons', width: 220, renderer: reasonsText
            }, {text: '操作', width: 100, menuDisabled: true, renderer: function () {
                return '<a class="hui-link" data-act="record">学业档案</a>';
            }}]
        });
        //#endregion

        //#region 教学运行
        var termOpHeadCmp = Ext.create('Ext.Component', {html: stateHtml('加载中…')});

        var metricStore = Ext.create('Ext.data.Store', {
            fields: ['metric', 'value', 'note', 'act']
        });

        function metricRows(dto) {
            return [
                {metric: '开课计划', value: dto.offeringCount},
                {metric: '教学班', value: dto.teachingClassCount, act: 'classes'},
                {metric: '选课学生', value: dto.enrolledStudentCount},
                {metric: '排课', value: dto.scheduleCount},
                {metric: '课次', value: dto.sessionCount,
                    note: '已完成 ' + numRaw(dto.completedSessionCount) + ' · 已取消 ' + numRaw(dto.cancelledSessionCount)},
                {metric: '考勤记录', value: dto.attendanceRecordCount},
                {metric: '考试', value: dto.examCount},
                {metric: '成绩发布', value: dto.publishedGradeCount,
                    note: '草稿 ' + numRaw(dto.draftGradeCount) + ' · 已提交 ' + numRaw(dto.submittedGradeCount)}
            ];
        }

        function metricValueText(value, meta, record) {
            var act = record.get('act'),
                text = value === null || value === undefined ? '—' : Ext.String.htmlEncode(String(value));

            return act ? '<a class="hui-link" data-act="' + act + '">' + text + '</a>' : text;
        }

        function loadTermOperation() {
            if (!activeSchoolId()) {
                termOpHeadCmp.setHtml(stateHtml('请先选择学校。'));
                metricStore.removeAll();
                return;
            }
            Hui.util.Api.request({url: 'admin/school/dashboard/term-operation?' + queryOf(scopedParams())})
                .then(function (dto) {
                    hideLoadError();
                    termOpHeadCmp.setHtml(headHtml(dto.termName + ' 教学运行',
                        dateText(dto.startDate) + ' ~ ' + dateText(dto.endDate)));
                    metricStore.loadData(metricRows(dto));
                }, function (error) {
                    termOpHeadCmp.setHtml(stateHtml('教学运行加载失败'));
                    showLoadError(error);
                });
        }

        var metricGrid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'school_home_term_metric_grid'}],
            store: metricStore,
            viewConfig: {emptyText: '选择学校后加载数据', stripeRows: true, enableTextSelection: true},
            columns: [{text: '指标', dataIndex: 'metric', width: 160, renderer: textOrDash}, {
                text: '数值', dataIndex: 'value', width: 120, renderer: metricValueText
            }, {text: '说明', dataIndex: 'note', flex: 1, renderer: textOrDash}]
        });
        //#endregion

        //#region 院系概况
        var deptHeadCmp = Ext.create('Ext.Component', {
            html: headHtml('院系概况', '按院系统计专业 / 教师 / 学生 / 教学班')
        });

        var deptGrid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'school_home_department_grid'}],
            store: deptStore,
            viewConfig: {emptyText: '选择学校后加载数据', stripeRows: true, enableTextSelection: true},
            columns: [{text: '院系编码', dataIndex: 'departmentCode', width: 120, renderer: textOrDash}, {
                text: '院系名称', dataIndex: 'departmentName', width: 200, renderer: textOrDash
            }, {text: '专业数', dataIndex: 'majorCount', width: 80}, {
                text: '教师数', dataIndex: 'teacherCount', width: 80
            }, {text: '学生数', dataIndex: 'studentCount', width: 80}, {
                text: '课程数', dataIndex: 'courseCount', width: 80
            }, {text: '教学班数', dataIndex: 'teachingClassCount', width: 90}, {
                text: '操作', width: 80, menuDisabled: true, renderer: function () {
                    return '<a class="hui-link" data-act="detail">详情</a>';
                }
            }]
        });
        //#endregion

        //#region 教学班窗口（行 → 教师教学档案）
        function tcStatusText(value) {
            var names = {ACTIVE: '进行中', CLOSED: '已结班'},
                label = names[value];

            return label ? Ext.String.htmlEncode(label) + '<span class="hui-cell-sub"> ' +
                Ext.String.htmlEncode(String(value)) + '</span>' : textOrDash(value);
        }

        var tcGrid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            // 教学班表挂在 Window 里，向上找不到带 menuCode 的页面面板，必须显式给出
            plugins: [{ptype: 'pLayout', menuCode: 'school.home', layoutKey: 'school_home_teaching_class_grid'}],
            store: tcStore,
            viewConfig: {emptyText: '暂无教学班', stripeRows: true, enableTextSelection: true},
            columns: [{text: '院系', dataIndex: 'departmentName', width: 140, renderer: textOrDash}, {
                text: '教学班编码', dataIndex: 'teachingClassCode', width: 120, renderer: textOrDash
            }, {text: '教学班名称', dataIndex: 'teachingClassName', width: 160, renderer: textOrDash}, {
                text: '课程', dataIndex: 'courseName', width: 160, renderer: textOrDash
            }, {text: '教师', dataIndex: 'teacherName', width: 100, renderer: textOrDash}, {
                text: '容量', dataIndex: 'capacity', width: 70
            }, {text: '选课人数', dataIndex: 'studentCount', width: 90}, {
                text: '课次数', dataIndex: 'sessionCount', width: 80
            }, {text: '考试数', dataIndex: 'examCount', width: 80}, {
                text: '成绩数', dataIndex: 'gradeRecordedCount', width: 80
            }, {text: '状态', dataIndex: 'status', width: 120, renderer: tcStatusText}, {
                text: '操作', width: 110, menuDisabled: true, renderer: function () {
                    return '<a class="hui-link" data-act="teacher">教师教学档案</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });

        var tcWindow = null;

        function openTeachingClasses() {
            if (!activeSchoolId()) {
                Ext.toast('请先选择学校');
                return;
            }
            if (!tcWindow) {
                // closeAction 用 hide：tcGrid 只有一份，销毁后第二次就打不开了
                tcWindow = Ext.create('Ext.window.Window', {
                    title: '教学班',
                    width: 1000,
                    height: 580,
                    modal: true,
                    resizable: true,
                    constrain: true,
                    closeAction: 'hide',
                    layout: 'fit',
                    items: [tcGrid]
                });
            }
            tcWindow.show();
            tcStore.loadPage(1);
        }
        //#endregion

        //#region 行内操作分发
        function bindRowActions(grid, handlers) {
            grid.on('cellclick', function (view, cell, colIdx, record, row, rowIndex, event) {
                var target = event.getTarget('[data-act]', 10),
                    act = target && target.getAttribute('data-act'),
                    handler = act && handlers[act];

                if (handler) {
                    handler(record);
                }
            });
        }

        bindRowActions(deptGrid, {detail: openDepartmentDetail});
        bindRowActions(warnGrid, {record: openStudentRecord});
        bindRowActions(tcGrid, {teacher: openTeacherRecord});
        bindRowActions(metricGrid, {classes: openTeachingClasses});
        //#endregion

        //#region 只读详情窗
        function readGrid(config) {
            return Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                sortableColumns: false,
                flex: config.flex,
                height: config.height,
                store: Ext.create('Ext.data.Store', {fields: config.fields, data: config.data || []}),
                viewConfig: {emptyText: '暂无数据', stripeRows: true, enableTextSelection: true},
                columns: config.columns
            });
        }

        function infoCmp(cards) {
            return Ext.create('Ext.Component', {html: cardsHtml(cards)});
        }

        function openDetailWindow(title, height, items) {
            return Ext.create('Ext.window.Window', {
                title: title,
                width: 900,
                height: height,
                modal: true,
                resizable: true,
                constrain: true,
                layout: {type: 'vbox', align: 'stretch'},
                scrollable: true,
                items: items
            }).show();
        }

        function openDepartmentDetail(record) {
            var departmentId = record.get('departmentId');

            Hui.util.Api.request({
                url: 'admin/school/dashboard/departments/' + encodeURIComponent(departmentId) + '?' +
                    queryOf(scopedParams())
            }).then(function (dto) {
                openDetailWindow(dto.departmentName + ' 院系详情', 560, [
                    infoCmp([
                        cardHtml('院系编码', textOrDash(dto.departmentCode)),
                        cardHtml('院系类型', textOrDash(dto.departmentType)),
                        cardHtml('专业数', numText(dto.majorCount)),
                        cardHtml('教师数', numText(dto.teacherCount)),
                        cardHtml('学生数', numText(dto.studentCount)),
                        cardHtml('课程数', numText(dto.courseCount)),
                        cardHtml('教学班数', numText(dto.teachingClassCount))
                    ]),
                    readGrid({
                        flex: 1,
                        fields: ['majorCode', 'majorName', 'studentCount', 'classCount', 'publishedGradeCount',
                            'averagePublishedScore'],
                        data: dto.majors || [],
                        columns: [{text: '专业编码', dataIndex: 'majorCode', width: 130, renderer: textOrDash}, {
                            text: '专业名称', dataIndex: 'majorName', width: 220, renderer: textOrDash
                        }, {text: '学生数', dataIndex: 'studentCount', width: 90}, {
                            text: '行政班数', dataIndex: 'classCount', width: 90
                        }, {text: '已发布成绩数', dataIndex: 'publishedGradeCount', width: 120}, {
                            text: '平均分', dataIndex: 'averagePublishedScore', width: 100, renderer: decimalText
                        }]
                    })
                ]);
            }, function (error) {
                Ext.toast(error.title || '加载失败 (' + error.status + ')');
            });
        }

        function openClassDetail(classId) {
            Hui.util.Api.request({
                url: 'admin/school/dashboard/classes/' + encodeURIComponent(classId) + '?' + queryOf(scopedParams())
            }).then(function (dto) {
                openDetailWindow(dto.className + ' 行政班情况', 320, [
                    infoCmp([
                        cardHtml('班级编码', textOrDash(dto.classCode)),
                        cardHtml('年级', textOrDash(dto.gradeName)),
                        cardHtml('班主任', dto.advisorTeacherName ? textOrDash(dto.advisorTeacherName) : '未设置'),
                        cardHtml('学生数', numText(dto.studentCount)),
                        cardHtml('待审批请假', numText(dto.pendingLeaveCount)),
                        cardHtml('预警学生数', numText(dto.warningStudentCount))
                    ])
                ]);
            }, function (error) {
                Ext.toast(error.title || '加载失败 (' + error.status + ')');
            });
        }

        function openStudentRecord(record) {
            var studentId = record.get('studentId');

            Hui.util.Api.request({
                url: 'admin/school/dashboard/students/' + encodeURIComponent(studentId) + '/academic-record?' +
                    queryOf(scopedParams())
            }).then(function (dto) {
                openDetailWindow(dto.studentName + '（' + (dto.studentNo || '') + '）学业档案', 680, [
                    infoCmp([
                        cardHtml('院系', textOrDash(dto.departmentName)),
                        cardHtml('专业', textOrDash(dto.majorName)),
                        cardHtml('行政班', textOrDash(dto.className)),
                        cardHtml('已发布课程', numText(dto.publishedCourseCount)),
                        cardHtml('已获学分', numText(dto.publishedCredits)),
                        cardHtml('平均分', decimalText(dto.averageScore)),
                        cardHtml('加权 GPA', decimalText(dto.weightedGpa)),
                        cardHtml('缺勤次数', numText(dto.absenceCount)),
                        cardHtml('请假次数', numText(dto.leaveCount))
                    ]),
                    readGrid({
                        height: 170,
                        fields: ['termName', 'courseCount', 'credits', 'averageScore', 'weightedGpa', 'absenceCount'],
                        data: dto.terms || [],
                        columns: [{text: '学期', dataIndex: 'termName', width: 200, renderer: textOrDash}, {
                            text: '课程数', dataIndex: 'courseCount', width: 80
                        }, {text: '学分', dataIndex: 'credits', width: 80}, {
                            text: '平均分', dataIndex: 'averageScore', width: 90, renderer: decimalText
                        }, {text: '加权 GPA', dataIndex: 'weightedGpa', width: 100, renderer: decimalText}, {
                            text: '缺勤次数', dataIndex: 'absenceCount', width: 90
                        }]
                    }),
                    readGrid({
                        flex: 1,
                        fields: ['termName', 'courseCode', 'courseName', 'credits', 'teacherName', 'totalScore',
                            'gradePoint', 'publishedAt'],
                        data: dto.courses || [],
                        columns: [{text: '学期', dataIndex: 'termName', width: 150, renderer: textOrDash}, {
                            text: '课程编码', dataIndex: 'courseCode', width: 120, renderer: textOrDash
                        }, {text: '课程名称', dataIndex: 'courseName', width: 180, renderer: textOrDash}, {
                            text: '学分', dataIndex: 'credits', width: 70
                        }, {text: '教师', dataIndex: 'teacherName', width: 100, renderer: textOrDash}, {
                            text: '总分', dataIndex: 'totalScore', width: 80, renderer: decimalText
                        }, {text: '绩点', dataIndex: 'gradePoint', width: 80, renderer: decimalText}, {
                            text: '发布时间', dataIndex: 'publishedAt', width: 140, renderer: timeText
                        }]
                    })
                ]);
            }, function (error) {
                Ext.toast(error.title || '加载失败 (' + error.status + ')');
            });
        }

        function openTeacherRecord(record) {
            var teacherId = record.get('teacherId');

            Hui.util.Api.request({
                url: 'admin/school/dashboard/teachers/' + encodeURIComponent(teacherId) + '/teaching-record?' +
                    queryOf(scopedParams())
            }).then(function (dto) {
                openDetailWindow(dto.teacherName + ' 教师教学档案', 600, [
                    infoCmp([
                        cardHtml('工号', textOrDash(dto.employeeNo)),
                        cardHtml('院系', textOrDash(dto.departmentName)),
                        cardHtml('职称', textOrDash(dto.title)),
                        cardHtml('教学班数', numText(dto.teachingClassCount)),
                        cardHtml('选课学生', numText(dto.enrollmentCount)),
                        cardHtml('课次数', numText(dto.sessionCount), '已完成 ' + numText(dto.completedSessionCount)),
                        cardHtml('考试数', numText(dto.examCount)),
                        cardHtml('已发布成绩数', numText(dto.publishedGradeCount)),
                        cardHtml('平均分', decimalText(dto.averagePublishedScore))
                    ]),
                    readGrid({
                        flex: 1,
                        fields: ['termName', 'teachingClassCount', 'enrollmentCount', 'sessionCount',
                            'completedSessionCount', 'examCount', 'publishedGradeCount', 'averagePublishedScore'],
                        data: dto.terms || [],
                        columns: [{text: '学期', dataIndex: 'termName', width: 200, renderer: textOrDash}, {
                            text: '教学班数', dataIndex: 'teachingClassCount', width: 90
                        }, {text: '选课学生', dataIndex: 'enrollmentCount', width: 90}, {
                            text: '课次数', dataIndex: 'sessionCount', width: 80
                        }, {text: '已完成课次', dataIndex: 'completedSessionCount', width: 100}, {
                            text: '考试数', dataIndex: 'examCount', width: 80
                        }, {text: '成绩数', dataIndex: 'publishedGradeCount', width: 80}, {
                            text: '平均分', dataIndex: 'averagePublishedScore', width: 90, renderer: decimalText
                        }]
                    })
                ]);
            }, function (error) {
                Ext.toast(error.title || '加载失败 (' + error.status + ')');
            });
        }
        //#endregion

        //#region 候选装载
        function termOptions() {
            var list = [{value: '', text: '当前学期（默认）'}];

            Ext.each(termRows, function (item) {
                if (item.enabled) {
                    list.push({value: item.id, text: item.name + (item.isCurrent ? '（当前）' : '')});
                }
            });
            return list;
        }

        function classOptions() {
            var list = [{value: '', text: '行政班情况：选择查看'}];

            Ext.each(classRows, function (item) {
                if (item.enabled) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        // 学校 / 学期 / 行政班三个候选仍走既有列表端点；院系与教师候选随筛选条一并移除
        function loadSchoolScoped(schoolId) {
            var base = '?pageSize=500&pageIndex=1&schoolId=' + encodeURIComponent(schoolId);

            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/academic/terms' + base}),
                Hui.util.Api.request({url: 'admin/school/academic/classes' + base})
            ]).then(function (results) {
                termRows = (results[0] && results[0].items) || [];
                classRows = (results[1] && results[1].items) || [];
                reseed(H_Term, termOptions());
                reseed(H_ClassPick, classOptions());
                reloadAll();
            }, function () {
                // 候选拉不到只影响下拉，主数据仍可能加载；重试按钮留在错误条上
                reseed(H_Term, termOptions());
                reseed(H_ClassPick, classOptions());
                reloadAll();
            });
        }

        function loadSources() {
            return Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}).then(function (page) {
                schoolCandidates = [];
                Ext.each((page && page.items) || [], function (item) {
                    if (item.enabled) {
                        schoolCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                    }
                });
                reseed(H_School, schoolCandidates);
                // 首页是全校聚合，默认落第一所在校，省得每次都要先点学校
                if (!H_School.getValue() && schoolCandidates.length > 0) {
                    H_School.setValue(schoolCandidates[0].value);
                    loadSchoolScoped(schoolCandidates[0].value);
                } else {
                    reloadAll();
                }
            }, function () {
                // 学校候选拉不到就无法进入工作台，错误条的重试会走 reloadAll
            });
        }
        //#endregion

        //#region 学生风险查询条
        function warnQueryBar() {
            function search() {
                warnStore.load();
            }

            return {
                xtype: 'toolbar',
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [H_Absence, H_Failed, {
                    text: '查询',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: search
                }, {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: function () {
                        H_Absence.setValue('');
                        H_Failed.setValue('');
                        search();
                    }
                }]
            };
        }
        //#endregion

        //#region 全量加载
        function reloadAll() {
            if (!activeSchoolId()) {
                dashCmp.setHtml(stateHtml('请先选择学校。'));
                termOpHeadCmp.setHtml(stateHtml('请先选择学校。'));
                warnHeadCmp.setHtml(headHtml('学生风险', '请先选择学校'));
                metricStore.removeAll();
                deptStore.removeAll();
                warnStore.removeAll();
                return;
            }
            loadDashboard();
            loadTermOperation();
            deptStore.load();
            warnStore.load();
        }
        //#endregion

        me.items = [loadErrorCmp, {
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [H_School, H_Term, H_ClassPick, '->', {
                xtype: 'tbtext',
                cls: 'hui-state-text',
                text: '切换学校 / 学期后自动刷新'
            }, {
                text: '刷新',
                iconCls: 'x-fa fa-rotate-right',
                ui: 'default-toolbar',
                handler: reloadAll
            }]
        }, {
            xtype: 'panel',
            flex: 1,
            border: false,
            scrollable: 'y',
            layout: {type: 'vbox', align: 'stretch'},
            items: [{
                xtype: 'panel',
                border: false,
                cls: 'hui-grid-card',
                margin: '0 8 10 8',
                layout: {type: 'vbox', align: 'stretch'},
                items: [dashCmp]
            }, {
                xtype: 'panel',
                border: false,
                cls: 'hui-grid-card',
                margin: '0 8 10 8',
                layout: {type: 'vbox', align: 'stretch'},
                items: [warnHeadCmp, warnQueryBar(), {
                    xtype: 'panel', border: false, height: 280, layout: 'fit', items: [warnGrid]
                }]
            }, {
                xtype: 'panel',
                border: false,
                cls: 'hui-grid-card',
                margin: '0 8 10 8',
                layout: {type: 'vbox', align: 'stretch'},
                items: [termOpHeadCmp, {
                    xtype: 'panel', border: false, height: 280, layout: 'fit', items: [metricGrid]
                }]
            }, {
                xtype: 'panel',
                border: false,
                cls: 'hui-grid-card',
                margin: '0 8 10 8',
                layout: {type: 'vbox', align: 'stretch'},
                items: [deptHeadCmp, {
                    xtype: 'panel', border: false, height: 240, layout: 'fit', items: [deptGrid]
                }]
            }]
        }];

        me.callParent(arguments);
        me.on('afterrender', loadSources, me, {single: true});
    }
});