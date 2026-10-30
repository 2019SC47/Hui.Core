/**
 * 学校首页工作台（P4.84：由 P4.69 的「统计卡 + 三张 grid」形态并入 Hui.view.home.Workbench）。
 *
 * 公共四块（公告 / 待办 / 常用功能 / 最近打开）由基类承担，本页只提供学校域概览与它的下钻入口。
 * 契约源 SchoolDashboardAdminController + SchoolDashboardDtos，首页用到四份聚合：
 * dashboard（全校聚合）、term-operation（学期口径）、departments（院系对比）、student-warnings（风险名单）。
 * 页面内不出现 grid：院系与风险改成可点条目，明细表留在弹窗里（弹窗不在禁令内）。
 * 🔴 dormitoryOccupancyRate 的量纲与 ERP 的比率字段不同：Core 直接返回百分数
 * （SchoolDashboardAdminService.cs:46 Math.Round(occupied * 100m / bedCount, 2)），不能再乘 100。
 */
Ext.define('Hui.view.school.Home', {
    extend: 'Hui.view.home.Workbench',
    alias: 'widget.school-home',

    requires: [
        'Ext.chart.CartesianChart',
        'Ext.chart.PolarChart',
        'Ext.chart.axis.Category',
        'Ext.chart.axis.Numeric',
        'Ext.chart.series.Bar',
        'Ext.chart.series.Gauge',
        // 生产构建不做动态加载：interactions 不在 requires 里就是 "c is not a constructor"
        'Ext.chart.interactions.ItemHighlight',
        'Ext.form.field.Number',
        'Hui.component.PagingBar'
    ],

    domainName: '学校工作台',

    schoolId: '',
    termId: '',
    // Core 的 SchoolStudentWarningQuery 把缺省定在 3 / 2，前端不预置数值：留空即由服务端定口径
    absenceThreshold: '',
    failedCourseThreshold: '',
    // 下钻弹窗建在页面实例上，双击同一条目会拿到两个异步响应，只保留一个
    detailWin: null,

    initComponent: function () {
        var me = this;

        me.callParent(arguments);

        // 基类的风险板块只广播 riskclick，具体去向由域自己定
        me.on('riskclick', function (view, risk) {
            if (risk && risk.student) {
                me.openStudentRecord(risk.student);
            }
        });
    },

    // ============================== 页头主控 ==============================

    buildHeaderExtra: function () {
        var me = this;

        return [
            {
                xtype: 'combobox',
                reference: 'schoolCombo',
                width: 210,
                margin: '0 0 0 12',
                emptyText: '请选择学校',
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: []},
                listeners: {
                    // 只绑 select 不绑 change：候选是程序 setValue 填的，change 会把概览重复打一遍
                    select: function (combo, selected) {
                        var id = selected[0].get('value');

                        if (id === me.schoolId) {
                            return;
                        }
                        me.schoolId = id;
                        me.termId = '';
                        me.loadTermAndClassOptions().then(function () {
                            me.loadOverviewSafe();
                        });
                    }
                }
            },
            {
                xtype: 'combobox',
                reference: 'termCombo',
                width: 190,
                margin: '0 0 0 8',
                emptyText: '当前学期（默认）',
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: []},
                listeners: {
                    select: function (combo, selected) {
                        var id = selected[0].get('value') || '';

                        if (id === me.termId) {
                            return;
                        }
                        me.termId = id;
                        me.loadOverviewSafe();
                    }
                }
            },
            {
                xtype: 'combobox',
                reference: 'classCombo',
                width: 200,
                margin: '0 0 0 8',
                emptyText: '行政班情况：选择查看',
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: []},
                listeners: {
                    // 行政班没有班级维度的概览页，dashboard 只给了单班详情端点，选一次看一次
                    select: function (combo, selected) {
                        me.openClassDetail(selected[0].get('value'));
                        combo.setValue('');
                    }
                }
            }
        ];
    },

    /**
     * 概览必须先有学校口径，而基类的 reload 会直接调 loadOverview，所以候选装载做成可重入的缓存 Promise。
     * 失败要清掉缓存，否则点「刷新」永远重放同一个 reject。
     */
    ensureScope: function () {
        var me = this;

        if (!me.scopeReady) {
            me.scopeReady = Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'})
                .then(function (page) {
                    var candidates = [];

                    Ext.each((page && page.items) || [], function (item) {
                        if (item.enabled) {
                            candidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                        }
                    });
                    me.reseed(me.lookupReference('schoolCombo'), candidates);
                    // 全校聚合没有"全部学校"这一档，默认落第一所在校
                    if (!me.schoolId && candidates.length) {
                        me.schoolId = candidates[0].value;
                        me.lookupReference('schoolCombo').setValue(me.schoolId);
                    }
                    return me.loadTermAndClassOptions();
                }).catch(function (error) {
                    me.scopeReady = null;
                    throw error;
                });
        }
        return me.scopeReady;
    },

    // 换学校后原选中值可能已不属于新候选：还在列表里就留着，不在才清
    reseed: function (combo, list) {
        var store = combo.getStore(),
            current = combo.getValue();

        store.loadData(list);
        if (current && !store.findRecord('value', current)) {
            current = '';
        }
        // 空串是假值，Ext 换 store 后不会重算显示，会残留旧候选文案，必须清空重设触发一次
        combo.clearValue();
        combo.setValue(current);
    },

    loadTermAndClassOptions: function () {
        var me = this,
            base = '?pageSize=500&pageIndex=1&schoolId=' + encodeURIComponent(me.schoolId);

        if (!me.schoolId) {
            return Promise.resolve();
        }
        return Promise.all([
            Hui.util.Api.request({url: 'admin/school/academic/terms' + base}),
            Hui.util.Api.request({url: 'admin/school/academic/classes' + base})
        ]).then(function (results) {
            me.termRows = (results[0] && results[0].items) || [];
            me.classRows = (results[1] && results[1].items) || [];
            me.reseed(me.lookupReference('termCombo'), me.termOptions());
            me.reseed(me.lookupReference('classCombo'), me.classOptions());
            me.termId = me.lookupReference('termCombo').getValue() || '';
        });
    },

    // 候选列表是全量返回，停用项不进下拉
    termOptions: function () {
        var list = [{value: '', text: '当前学期（默认）'}];

        Ext.each(this.termRows || [], function (item) {
            if (item.enabled) {
                list.push({value: item.id, text: item.name + (item.isCurrent ? '（当前）' : '')});
            }
        });
        return list;
    },

    classOptions: function () {
        var list = [{value: '', text: '行政班情况：选择查看'}];

        Ext.each(this.classRows || [], function (item) {
            if (item.enabled) {
                list.push({value: item.id, text: item.name + '（' + item.code + '）'});
            }
        });
        return list;
    },

    // ============================== 取数 ==============================

    scopeParams: function () {
        var params = {schoolId: this.schoolId};

        if (this.termId) {
            params.termId = this.termId;
        }
        return params;
    },

    // 空值不拼进查询串：Core 的可空参数收到空串会走模型绑定失败而不是 null
    queryOf: function (params) {
        var parts = [];

        Ext.iterate(params, function (key, value) {
            if (value !== '' && value !== null && value !== undefined) {
                parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
            }
        });
        return parts.join('&');
    },

    warningQuery: function () {
        var params = this.scopeParams();

        if (this.absenceThreshold) {
            params.absenceThreshold = this.absenceThreshold;
        }
        if (this.failedCourseThreshold) {
            params.failedCourseThreshold = this.failedCourseThreshold;
        }
        return this.queryOf(params);
    },

    // 四份聚合彼此独立：学校没设当前学期时 term-operation 会 403，不能因此把整页概览清空
    soft: function (promise) {
        return promise.catch(function () {
            return null;
        });
    },

    loadOverview: function () {
        var me = this;

        return me.ensureScope().then(function () {
            var scope;

            if (!me.schoolId) {
                me.setOverviewMessage('没有可管理的在办学校，请先在学校组织里维护学校。');
                me.setRisks([]);
                return;
            }
            scope = me.queryOf(me.scopeParams());
            return Promise.all([
                me.soft(Hui.util.Api.request({url: 'admin/school/dashboard?' + scope})),
                me.soft(Hui.util.Api.request({url: 'admin/school/dashboard/term-operation?' + scope})),
                me.soft(Hui.util.Api.request({url: 'admin/school/dashboard/departments?' + scope})),
                me.soft(Hui.util.Api.request({url: 'admin/school/dashboard/student-warnings?' + me.warningQuery()}))
            ]).then(function (results) {
                var risks = me.riskRows(results[3]),
                    sections = [
                        me.todoSection(results[0]),
                        me.scaleSection(results[0]),
                        me.dormSection(results[0]),
                        me.operationSection(results[1]),
                        me.flowSection(results[1]),
                        me.departmentSection(results[2])
                    ];

                me.setRisks(risks, me.riskCountText(risks.length));
                me.setOverview(sections.filter(function (section) {
                    return !!section;
                }));
                if (!results[1]) {
                    me.setState('教学运行未取到：该校没有可用学期', 'warn');
                }
            });
        });
    },

    // 阈值只影响风险名单，重取一次即可，不重打其余三份聚合
    loadWarnings: function () {
        var me = this,
            rows;

        if (!me.schoolId) {
            me.setRisks([]);
            return Promise.resolve();
        }
        return Hui.util.Api.request({url: 'admin/school/dashboard/student-warnings?' + me.warningQuery()})
            .then(function (list) {
                rows = me.riskRows(list);
                me.setRisks(rows, me.riskCountText(rows.length));
            });
    },

    riskRows: function (rows) {
        return (rows || []).map(function (row) {
            var where = [row.departmentName, row.className].filter(function (item) {
                    return !!item;
                }).join(' / ');

            return {
                code: row.studentId,
                // Core 不返回严重度，前端不自作分级：一律同一档，避免排出假的轻重次序
                level: 'warning',
                title: row.studentName + '（' + row.studentNo + '）',
                description: where + '　缺勤 ' + row.absenceCount + ' 次 · 不及格 ' + row.failedCourseCount +
                    ' 门' + (row.reasons && row.reasons.length ? '：' + row.reasons.join('；') : ''),
                student: row
            };
        });
    },

    /** 空阈值时生效的是服务端缺省（SchoolDashboardDtos.cs:78-79 的 3 / 2），文案要报生效值而不是空 */
    riskCountText: function (count) {
        return count ? count + ' 人　缺勤≥' + (this.absenceThreshold || 3) + '　不及格≥' +
            (this.failedCourseThreshold || 2) : '无预警学生';
    },

    // ============================== 板块 ==============================

    todoSection: function (dto) {
        if (!dto) {
            return this.messageSection('本学期要处理的', '全校聚合未取到，点页头"刷新"重试。');
        }
        return this.metricSection('本学期要处理的',
            dto.schoolName + '　当前学期：' + (dto.currentTermName || '未设置'), [
                {
                    label: '请假待审', value: this.intText(dto.pendingLeaveCount),
                    tip: 'PENDING 状态的学生请假申请数', ref: 'school.student.leave'
                },
                {
                    label: '成绩待提交', value: this.intText(dto.draftGradeCount),
                    tip: '当前学期 DRAFT 状态成绩记录数', ref: 'school.teaching.grade'
                },
                {
                    label: '成绩待发布', value: this.intText(dto.submittedGradeCount),
                    tip: '当前学期 SUBMITTED 状态成绩记录数', ref: 'school.teaching.grade'
                },
                {
                    label: '临近考试', value: this.intText(dto.upcomingExamCount),
                    tip: '开始时间未到且属于当前学期的考试数', ref: 'school.teaching.exam'
                },
                {
                    label: '今日课次', value: this.intText(dto.todaySessionCount),
                    tip: '课次日期为今天且未取消的课次数', ref: 'school.teaching.session'
                }
            ]);
    },

    scaleSection: function (dto) {
        if (!dto) {
            return null;
        }
        return this.metricSection('在校规模', '启用档案计数', [
            {label: '院系', value: this.intText(dto.departmentCount), tip: '启用状态的院系数', ref: 'school.org.department'},
            {label: '教师', value: this.intText(dto.teacherCount), tip: '启用状态的教师档案数', ref: 'school.people.teacher'},
            {label: '学生', value: this.intText(dto.studentCount), tip: '启用状态的学生档案数', ref: 'school.people.student'},
            {label: '课程', value: this.intText(dto.courseCount), tip: '启用状态的课程数', ref: 'school.academic.course'},
            {
                label: '在读教学班', value: this.intText(dto.activeTeachingClassCount),
                tip: '当前学期 ACTIVE 状态的教学班数', ref: 'school.teaching.class'
            }
        ]);
    },

    /**
     * 宿舍入住率：Core 的 dormitoryOccupancyRate 已经是百分数，而且 bedCount 为 0 时同样返回 0，
     * 所以床位为 0 不能读成"入住率 0%"，要单独给一句话。
     */
    dormSection: function (dto) {
        var me = this,
            beds = dto ? dto.dormitoryBedCount : 0,
            rate = beds ? Number(dto.dormitoryOccupancyRate) : 0;

        if (!dto) {
            return null;
        }
        return {
            xtype: 'hui-home-section',
            title: '宿舍入住',
            countText: beds ? me.dormText(dto) : '未维护床位',
            height: 200,
            secActions: [{
                text: '宿舍分配',
                handler: function () {
                    me.openMenuByCode('school.student.dormitory');
                }
            }],
            items: beds ? [{
                xtype: 'container',
                layout: {type: 'hbox', align: 'middle'},
                items: [
                    {
                        xtype: 'polar',
                        height: 150,
                        width: 240,
                        store: {fields: ['rate'], data: [{rate: rate / 100}]},
                        series: [{
                            type: 'gauge',
                            angleField: 'rate',
                            center: [0.5, 0.78],
                            radius: 90,
                            donut: 62,
                            layers: [
                                {stress: [0, 1], width: 22, style: {stroke: '#eef1f4'}, smooth: 6},
                                {stress: [0, rate / 100], width: 22, style: {stroke: '#157fcc'}, smooth: 6}
                            ]
                        }]
                    },
                    {
                        xtype: 'component',
                        cls: 'hui-home-gauge-caption',
                        margin: '0 0 0 12',
                        html: '<b>入住率　' + Ext.util.Format.number(rate, '0,000.00') + '%</b><br>' +
                            Ext.String.htmlEncode(me.dormText(dto))
                    }
                ]
            }] : [{
                xtype: 'component',
                cls: 'hui-home-state',
                margin: 10,
                html: '该校还没有启用中的宿舍床位，入住率无从计算。'
            }]
        };
    },

    dormText: function (dto) {
        return '已住 ' + this.intText(dto.occupiedDormitoryBedCount) + ' / 床位 ' +
            this.intText(dto.dormitoryBedCount) + ' 床';
    },

    operationSection: function (op) {
        var me = this;

        if (!op) {
            return me.messageSection('教学运行', '需要当前学校存在可用学期；未设置当前学期时按最早的一项取。');
        }
        return me.metricSection(op.termName + ' 教学运行',
            me.dateText(op.startDate) + ' ~ ' + me.dateText(op.endDate), [
                {
                    label: '开课计划', value: me.intText(op.offeringCount),
                    tip: '该学期开课计划数', ref: 'school.teaching.offering'
                },
                {
                    label: '教学班', value: me.intText(op.teachingClassCount),
                    tip: '该学期教学班数；带教师档案的聚合视图在"教学班明细"', ref: 'school.teaching.class'
                },
                {
                    label: '选课学生', value: me.intText(op.enrolledStudentCount),
                    tip: '该学期选课记录覆盖的学生数', ref: 'school.teaching.enrollment'
                },
                {
                    label: '排课', value: me.intText(op.scheduleCount),
                    tip: '该学期排课记录数', ref: 'school.teaching.schedule'
                },
                {
                    label: '课次', value: me.intText(op.sessionCount),
                    sub: '已完成 ' + op.completedSessionCount + ' · 已取消 ' + op.cancelledSessionCount,
                    tip: '该学期课次数，含已完成与已取消', ref: 'school.teaching.session'
                },
                {
                    label: '考勤记录', value: me.intText(op.attendanceRecordCount),
                    tip: '该学期已登记的考勤记录数', ref: 'school.teaching.attendance'
                },
                {label: '考试', value: me.intText(op.examCount), tip: '该学期考试数', ref: 'school.teaching.exam'},
                {
                    label: '成绩发布', value: me.intText(op.publishedGradeCount),
                    sub: '草稿 ' + op.draftGradeCount + ' · 已提交 ' + op.submittedGradeCount,
                    tip: 'PUBLISHED 状态成绩记录数', ref: 'school.teaching.grade'
                }
            ], [{
                text: '教学班明细',
                tooltip: '打开该学期教学班列表，行内可看教师教学档案',
                handler: function () {
                    me.openTeachingClasses();
                }
            }]);
    },

    flowSection: function (op) {
        if (!op) {
            return null;
        }
        return {
            xtype: 'hui-home-section',
            title: '课次与成绩流转',
            countText: '各段数量，基数不同不做转化率',
            height: 230,
            // 板块体默认 auto 布局：图表没有确定高度时画布直接是 0px，看着像"这块没图"。
            // fit 让板块剩余高度全部交给图表。
            layout: 'fit',
            items: [{
                xtype: 'cartesian',
                inset: 14,
                store: {
                    fields: ['stage', 'value'],
                    data: [
                        {stage: '课次', value: op.sessionCount},
                        {stage: '已完成课次', value: op.completedSessionCount},
                        {stage: '已取消课次', value: op.cancelledSessionCount},
                        {stage: '考勤记录', value: op.attendanceRecordCount},
                        {stage: '考试', value: op.examCount},
                        {stage: '成绩草稿', value: op.draftGradeCount},
                        {stage: '成绩已提交', value: op.submittedGradeCount},
                        {stage: '成绩已发布', value: op.publishedGradeCount}
                    ]
                },
                axes: [
                    {type: 'numeric', position: 'left', grid: true, label: {fontSize: 10}},
                    {type: 'category', position: 'bottom', label: {fontSize: 10}}
                ],
                interactions: ['itemhighlight'],
                series: [{
                    type: 'bar',
                    xField: 'stage',
                    yField: 'value',
                    label: {field: 'value', display: 'insideEnd', fontSize: 10}
                }]
            }]
        };
    },

    departmentSection: function (rows) {
        var me = this;

        if (!rows) {
            return me.messageSection('院系概况', '院系统计未取到');
        }
        return {
            xtype: 'hui-home-section',
            title: '院系概况',
            countText: rows.length + ' 个院系',
            maxHeight: 220,
            secActions: [{
                text: '院系管理',
                handler: function () {
                    me.openMenuByCode('school.org.department');
                }
            }],
            items: [{
                xtype: 'hui-home-entries',
                emptyText: '<div class="hui-home-entries-empty">该校还没有启用中的院系</div>',
                entries: rows.map(function (row) {
                    return {
                        color: '#157fcc',
                        primary: row.departmentName,
                        secondary: '专业 ' + row.majorCount + ' · 课程 ' + row.courseCount +
                            ' · 教学班 ' + row.teachingClassCount,
                        meta: '教师 ' + row.teacherCount + ' · 学生 ' + row.studentCount,
                        ref: row.departmentId
                    };
                }),
                listeners: {
                    entryclick: function (view, record) {
                        me.openDepartmentDetail(record.get('ref'));
                    }
                }
            }]
        };
    },

    /**
     * 风险阈值放板块头而不是页头：它只改学生风险名单，放页头会被读成"全校口径都变了"。
     * tools 按声明顺序从右往左排，所以要让输入框在左、按钮在右就得反着声明。
     */
    buildRiskSection: function () {
        var me = this;

        return {
            xtype: 'hui-home-section',
            reference: 'riskSec',
            title: '学生风险',
            countText: '',
            height: 190,
            secActions: [
                {
                    text: '调整口径',
                    tooltip: '按新阈值只重取学生风险名单',
                    handler: function () {
                        me.applyRiskThreshold();
                    }
                },
                {
                    xtype: 'numberfield',
                    reference: 'failedThreshold',
                    width: 96,
                    margin: '0 4 0 0',
                    hideTrigger: true,
                    allowDecimals: false,
                    minValue: 1,
                    maxValue: 100,
                    emptyText: '不及格≥'
                },
                {
                    xtype: 'numberfield',
                    reference: 'absenceThreshold',
                    width: 90,
                    margin: '0 4 0 0',
                    hideTrigger: true,
                    allowDecimals: false,
                    minValue: 1,
                    maxValue: 100,
                    emptyText: '缺勤≥'
                }
            ],
            items: [{
                xtype: 'hui-home-entries',
                reference: 'riskList',
                emptyText: '<div class="hui-home-entries-empty">当前口径下没有触发预警的学生</div>',
                listeners: {
                    entryclick: function (view, record) {
                        me.openRiskTarget(record);
                    }
                }
            }]
        };
    },

    applyRiskThreshold: function () {
        var me = this,
            abs = me.lookupReference('absenceThreshold').getValue(),
            failed = me.lookupReference('failedThreshold').getValue();

        me.absenceThreshold = abs === null || abs === undefined ? '' : String(abs);
        me.failedCourseThreshold = failed === null || failed === undefined ? '' : String(failed);
        me.loadWarnings().catch(function (error) {
            me.setState(error.title || '风险名单加载失败', 'bad');
        });
    },

    metricSection: function (title, countText, tiles, extraActions) {
        var me = this;

        return {
            xtype: 'hui-home-section',
            title: title,
            countText: countText,
            maxHeight: 170,
            secActions: extraActions || null,
            items: [{
                xtype: 'hui-home-metrics',
                tiles: tiles,
                listeners: {
                    tileclick: function (cmp, tile) {
                        if (tile && tile.ref) {
                            me.openMenuByCode(tile.ref);
                        }
                    }
                }
            }]
        };
    },

    messageSection: function (title, text) {
        return {
            xtype: 'hui-home-section',
            title: title,
            countText: '',
            height: 110,
            items: [{
                xtype: 'component',
                cls: 'hui-home-state',
                margin: 10,
                html: Ext.String.htmlEncode(text)
            }]
        };
    },

    // ============================== 下钻弹窗 ==============================

    openDepartmentDetail: function (departmentId) {
        var me = this;

        Hui.util.Api.request({
            url: 'admin/school/dashboard/departments/' + encodeURIComponent(departmentId) + '?' +
                me.queryOf(me.scopeParams())
        }).then(function (dto) {
            me.openDetailWindow(dto.departmentName + ' 院系详情', 560, [
                me.infoCmp([
                    me.card('院系编码', me.textOrDash(dto.departmentCode)),
                    me.card('院系类型', me.textOrDash(dto.departmentType)),
                    me.card('专业数', me.numText(dto.majorCount)),
                    me.card('教师数', me.numText(dto.teacherCount)),
                    me.card('学生数', me.numText(dto.studentCount)),
                    me.card('课程数', me.numText(dto.courseCount)),
                    me.card('教学班数', me.numText(dto.teachingClassCount))
                ]),
                me.readGrid({
                    flex: 1,
                    fields: ['majorCode', 'majorName', 'studentCount', 'classCount', 'publishedGradeCount',
                        'averagePublishedScore'],
                    data: dto.majors || [],
                    columns: [{text: '专业编码', dataIndex: 'majorCode', width: 130, renderer: me.textOrDash}, {
                        text: '专业名称', dataIndex: 'majorName', width: 220, renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)
                    }, {text: '学生数', dataIndex: 'studentCount', width: 90}, {
                        text: '行政班数', dataIndex: 'classCount', width: 90
                    }, {text: '已发布成绩数', dataIndex: 'publishedGradeCount', width: 120}, {
                        text: '平均分', dataIndex: 'averagePublishedScore', width: 100, renderer: me.decimalText
                    }]
                })
            ]);
        }, function (error) {
            Ext.toast(error.title || '加载失败 (' + error.status + ')');
        });
    },

    openClassDetail: function (classId) {
        var me = this;

        Hui.util.Api.request({
            url: 'admin/school/dashboard/classes/' + encodeURIComponent(classId) + '?' +
                me.queryOf(me.scopeParams())
        }).then(function (dto) {
            me.openDetailWindow(dto.className + ' 行政班情况', 340, [
                me.infoCmp([
                    me.card('班级编码', me.textOrDash(dto.classCode)),
                    me.card('院系', me.textOrDash(dto.departmentName)),
                    me.card('专业', me.textOrDash(dto.majorName)),
                    me.card('年级', me.textOrDash(dto.gradeName)),
                    me.card('班主任', dto.advisorTeacherName ? me.textOrDash(dto.advisorTeacherName) : '未设置'),
                    me.card('学生数', me.numText(dto.studentCount)),
                    me.card('待审批请假', me.numText(dto.pendingLeaveCount)),
                    me.card('预警学生数', me.numText(dto.warningStudentCount))
                ])
            ]);
        }, function (error) {
            Ext.toast(error.title || '加载失败 (' + error.status + ')');
        });
    },

    openStudentRecord: function (student) {
        var me = this;

        Hui.util.Api.request({
            url: 'admin/school/dashboard/students/' + encodeURIComponent(student.studentId) + '/academic-record?' +
                me.queryOf(me.scopeParams())
        }).then(function (dto) {
            me.openDetailWindow(dto.studentName + '（' + (dto.studentNo || '') + '）学业档案', 680, [
                me.infoCmp([
                    me.card('院系', me.textOrDash(dto.departmentName)),
                    me.card('专业', me.textOrDash(dto.majorName)),
                    me.card('行政班', me.textOrDash(dto.className)),
                    me.card('已发布课程', me.numText(dto.publishedCourseCount)),
                    me.card('已获学分', me.numText(dto.publishedCredits)),
                    me.card('平均分', me.decimalText(dto.averageScore)),
                    me.card('加权 GPA', me.decimalText(dto.weightedGpa)),
                    me.card('缺勤次数', me.numText(dto.absenceCount)),
                    me.card('请假次数', me.numText(dto.leaveCount))
                ]),
                me.readGrid({
                    height: 170,
                    fields: ['termName', 'courseCount', 'credits', 'averageScore', 'weightedGpa', 'absenceCount'],
                    data: dto.terms || [],
                    columns: [{text: '学期', dataIndex: 'termName', width: 200, renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)}, {
                        text: '课程数', dataIndex: 'courseCount', width: 80
                    }, {text: '学分', dataIndex: 'credits', width: 80}, {
                        text: '平均分', dataIndex: 'averageScore', width: 90, renderer: me.decimalText
                    }, {text: '加权 GPA', dataIndex: 'weightedGpa', width: 100, renderer: me.decimalText}, {
                        text: '缺勤次数', dataIndex: 'absenceCount', width: 90
                    }]
                }),
                me.readGrid({
                    flex: 1,
                    fields: ['termName', 'courseCode', 'courseName', 'credits', 'teacherName', 'totalScore',
                        'gradePoint', 'publishedAt'],
                    data: dto.courses || [],
                    columns: [{text: '学期', dataIndex: 'termName', width: 150, renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)}, {
                        text: '课程编码', dataIndex: 'courseCode', width: 120, renderer: me.textOrDash
                    }, {
                        text: '课程名称', dataIndex: 'courseName', width: 180,
                        renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)
                    }, {text: '学分', dataIndex: 'credits', width: 70}, {
                        text: '教师', dataIndex: 'teacherName', width: 100, renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)
                    }, {text: '总分', dataIndex: 'totalScore', width: 80, renderer: me.decimalText}, {
                        text: '绩点', dataIndex: 'gradePoint', width: 80, renderer: me.decimalText
                    }, {text: '发布时间', dataIndex: 'publishedAt', width: 140, renderer: me.dateTimeText}]
                })
            ]);
        }, function (error) {
            Ext.toast(error.title || '加载失败 (' + error.status + ')');
        });
    },

    /**
     * 教学班明细留在弹窗：指标点"教学班"跳的是维护页，这里给的是带教师档案下钻的聚合视图。
     * 窗、表、store 各建一份常驻 —— store 的 beforeload 现场读页头口径，所以换学校/学期后不必重挂 store，
     * 也就不碰分页条的 store 引用；closeAction 用 hide，销毁后第二次就打开的是空窗。
     */
    openTeachingClasses: function () {
        var me = this;

        if (!me.schoolId) {
            Ext.toast('请先选择学校');
            return;
        }
        me.tcStore = me.tcStore || Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['teachingClassId', 'termId', 'departmentName', 'teachingClassCode', 'teachingClassName',
                'courseCode', 'courseName', 'teacherId', 'teacherName', 'capacity', 'studentCount', 'sessionCount',
                'examCount', 'gradeRecordedCount', 'status'],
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
                beforeload: function (target) {
                    target.proxy.extraParams = me.scopeParams();
                }
            }
        });

        if (!me.tcWindow) {
            me.tcGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                sortableColumns: false,
                // 教学班表挂在 Window 里，向上找不到带 menuCode 的页面面板，必须显式给出
                plugins: [{ptype: 'pLayout', menuCode: 'school.home', layoutKey: 'school_home_teaching_class_grid'}],
                store: me.tcStore,
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '该学期暂无教学班',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '院系', dataIndex: 'departmentName', width: 140,
                    renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)
                }, {
                    text: '教学班编码', dataIndex: 'teachingClassCode', width: 120, renderer: me.textOrDash
                }, {
                    text: '教学班名称', dataIndex: 'teachingClassName', width: 160,
                    renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)
                }, {
                    text: '课程', dataIndex: 'courseName', width: 160, renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)
                }, {
                    text: '教师', dataIndex: 'teacherName', width: 100, renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)
                }, {text: '容量', dataIndex: 'capacity', width: 70}, {
                    text: '选课人数', dataIndex: 'studentCount', width: 90
                }, {text: '课次数', dataIndex: 'sessionCount', width: 80}, {
                    text: '考试数', dataIndex: 'examCount', width: 80
                }, {text: '成绩数', dataIndex: 'gradeRecordedCount', width: 80}, {
                    text: '状态', dataIndex: 'status', width: 120, renderer: me.tcStatusText
                }, {
                    text: '操作', width: 110, menuDisabled: true, renderer: function () {
                        return '<a class="hui-link" data-act="teacher">教师教学档案</a>';
                    }
                }],
                bbar: {xtype: 'hui-paging'},
                listeners: {
                    cellclick: function (view, cell, colIdx, record, row, rowIndex, event) {
                        var target = event.getTarget('[data-act]', 10);

                        if (target && target.getAttribute('data-act') === 'teacher') {
                            me.openTeacherRecord(record.get('teacherId'));
                        }
                    }
                }
            });
            me.tcWindow = Ext.create('Ext.window.Window', {
                title: '教学班明细',
                width: 1000,
                height: 560,
                modal: true,
                resizable: true,
                constrain: true,
                closeAction: 'hide',
                layout: 'fit',
                items: [me.tcGrid]
            });
        }
        me.tcWindow.show();
        me.tcStore.loadPage(1);
    },

    openTeacherRecord: function (teacherId) {
        var me = this;

        if (!teacherId) {
            Ext.toast('该课程记录没有教师关联');
            return;
        }
        Hui.util.Api.request({
            url: 'admin/school/dashboard/teachers/' + encodeURIComponent(teacherId) + '/teaching-record?' +
                me.queryOf(me.scopeParams())
        }).then(function (dto) {
            me.openDetailWindow(dto.teacherName + ' 教师教学档案', 600, [
                me.infoCmp([
                    me.card('工号', me.textOrDash(dto.employeeNo)),
                    me.card('院系', me.textOrDash(dto.departmentName)),
                    me.card('职称', me.textOrDash(dto.title)),
                    me.card('教学班数', me.numText(dto.teachingClassCount)),
                    me.card('选课学生', me.numText(dto.enrollmentCount)),
                    me.card('课次数', me.numText(dto.sessionCount), '已完成 ' + me.numText(dto.completedSessionCount)),
                    me.card('考试数', me.numText(dto.examCount)),
                    me.card('已发布成绩数', me.numText(dto.publishedGradeCount)),
                    me.card('平均分', me.decimalText(dto.averagePublishedScore))
                ]),
                me.readGrid({
                    flex: 1,
                    fields: ['termName', 'teachingClassCount', 'enrollmentCount', 'sessionCount',
                        'completedSessionCount', 'examCount', 'publishedGradeCount', 'averagePublishedScore'],
                    data: dto.terms || [],
                    columns: [{
                        text: '学期', dataIndex: 'termName', width: 200,
                        renderer: Hui.util.GridCrud.qtipOf(me.textOrDash)
                    }, {
                        text: '教学班数', dataIndex: 'teachingClassCount', width: 90
                    }, {text: '选课学生', dataIndex: 'enrollmentCount', width: 90}, {
                        text: '课次数', dataIndex: 'sessionCount', width: 80
                    }, {text: '已完成课次', dataIndex: 'completedSessionCount', width: 100}, {
                        text: '考试数', dataIndex: 'examCount', width: 80
                    }, {text: '成绩数', dataIndex: 'publishedGradeCount', width: 80}, {
                        text: '平均分', dataIndex: 'averagePublishedScore', width: 90, renderer: me.decimalText
                    }]
                })
            ]);
        }, function (error) {
            Ext.toast(error.title || '加载失败 (' + error.status + ')');
        });
    },

    // ============================== 弹窗内构件 ==============================

    openDetailWindow: function (title, height, items) {
        var me = this,
            win = me.detailWin;

        // 下钻都是先异步取详情再建窗，双击同一条目会拿到两个响应；
        // 已开窗时释放这次多建的构件，只把现有窗提到前面
        if (win && !win.destroyed) {
            Ext.each(items, function (item) {
                if (item && item.destroy) {
                    item.destroy();
                }
            });
            win.toFront();
            return win;
        }
        win = Ext.create('Ext.window.Window', {
            // 弹窗标题走 panel/Title.js:460 的 setHtml，名称是库里的自由文本
            title: Ext.String.htmlEncode(title),
            width: 900,
            height: height,
            modal: true,
            resizable: true,
            constrain: true,
            layout: {type: 'vbox', align: 'stretch'},
            scrollable: true,
            items: items
        });
        me.detailWin = win;
        win.on('destroy', function () {
            me.detailWin = null;
        });
        return win.show();
    },

    readGrid: function (config) {
        return Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            flex: config.flex,
            height: config.height,
            store: Ext.create('Ext.data.Store', {fields: config.fields, data: config.data || []}),
            viewConfig: {
                deferEmptyText: false,
                emptyText: '暂无数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: config.columns
        });
    },

    card: function (label, value, sub) {
        return '<div class="hui-stat-card"><div class="hui-stat-card__label">' + Ext.String.htmlEncode(label) +
            '</div><div class="hui-stat-card__value">' + Ext.String.htmlEncode(value) + '</div>' +
            (sub ? '<div class="hui-stat-card__sub">' + Ext.String.htmlEncode(sub) + '</div>' : '') + '</div>';
    },

    infoCmp: function (cards) {
        return Ext.create('Ext.Component', {html: '<div class="hui-stat-grid">' + cards.join('') + '</div>'});
    },

    // ============================== 文本与数值口径 ==============================

    intText: function (value) {
        return value === null || value === undefined ? '—' : Ext.util.Format.number(value, '0,000');
    },

    // 计数类整数：0 是有效值，不能当空
    numText: function (value) {
        return value === null || value === undefined ? '—' : Ext.String.htmlEncode(String(value));
    },

    textOrDash: function (value) {
        return value === null || value === undefined || value === '' ? '—' : Ext.String.htmlEncode(String(value));
    },

    decimalText: function (value) {
        return value === null || value === undefined ? '—' : Number(value).toFixed(2);
    },

    tcStatusText: function (value) {
        var names = {ACTIVE: '进行中', CLOSED: '已结班'},
            label = names[value];

        return label ? Ext.String.htmlEncode(label) + '<span class="hui-cell-sub"> ' +
            Ext.String.htmlEncode(String(value)) + '</span>' : this.textOrDash(value);
    },

    // 教学班弹窗、下钻弹窗与 store 常驻在页面实例上，页签关闭后它们不在组件树里，不会被 Ext 自动销毁
    onDestroy: function () {
        var me = this;

        if (me.detailWin) {
            me.detailWin.destroy();
            me.detailWin = null;
        }
        if (me.tcWindow) {
            me.tcWindow.destroy();
            me.tcWindow = null;
        }
        if (me.tcStore) {
            me.tcStore.destroy();
            me.tcStore = null;
        }
        me.tcGrid = null;
        me.callParent(arguments);
    }
});
