Ext.define('Hui.view.school.student.Graduation', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-student-graduation',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.util.Api',
        'Hui.component.PagingBar',
        'Ext.form.field.ComboBox',
        'Ext.form.field.Display',
        'Ext.form.field.Number',
        'Ext.grid.column.Check',
        'Ext.grid.plugin.CellEditing',
        'Ext.grid.Panel',
        'Ext.tab.Panel',
        'Ext.window.MessageBox',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 培养方案（DRAFT→PUBLISHED，无撤销无删除）与毕业审查（每次发起追加一批结果行）。
    // 契约逐字段取自 SchoolGraduationAdminController + SchoolGraduationAdminService：
    //   方案列表不吃 keyword 与 Id，只有下拉候选那个端点吃；审查列表没有关键字框也没有编辑端点。
    //   审查结果由服务端算：必修未过、学分不足、专业年级不一致、学籍状态不符，页面不重算也不给"手工改结果"的入口。
    initComponent: function () {
        var me = this,
            schoolCandidates = [],
            majorsBySchool = {},
            gradesBySchool = {},
            coursesBySchool = {},
            studentsBySchool = {},
            plansBySchool = {},
            planStatusMap = {
                DRAFT: {text: '草稿', cls: 'hui-tag-off'},
                PUBLISHED: {text: '已发布', cls: 'hui-tag-ok'}
            },
            checkResultMap = {
                PASS: {text: '符合毕业条件', cls: 'hui-tag-ok'},
                FAIL: {text: '不符合毕业条件', cls: 'hui-tag-off'},
                MANUAL_REVIEW: {text: '需人工复核', cls: 'hui-tag-warn'}
            },
            issueMap = {
                PLAN_SCOPE_MISMATCH: {text: '专业年级不一致', cls: 'hui-tag-warn'},
                STUDENT_STATUS: {text: '学籍状态不符', cls: 'hui-tag-off'},
                REQUIRED_COURSE_NOT_PASSED: {text: '必修课程未过', cls: 'hui-tag-warn'},
                INSUFFICIENT_CREDITS: {text: '学分不足', cls: 'hui-tag-off'}
            },
            studentStatusMap = {
                ACTIVE: {text: '在读', cls: 'hui-tag-ok'},
                SUSPENDED: {text: '休学', cls: 'hui-tag-warn'},
                WITHDRAWN: {text: '退学', cls: 'hui-tag-off'},
                GRADUATED: {text: '已毕业', cls: 'hui-tag-off'},
                OTHER: {text: '其他', cls: 'hui-tag-off'}
            },
            planGates = {
                NEW: {write: true, save: '保存草稿', publish: false,
                    note: '新建出来的是草稿，还不能用来发起毕业审查；把课程与学分定好后发布即可启用。'},
                DRAFT: {write: true, save: '保存修改', publish: true,
                    note: '草稿还能继续改课程与学分；一发布，专业、年级、版本号、及格线与学分就都定下来了。'},
                PUBLISHED: {write: false, save: null, publish: false,
                    note: '已发布的方案只能用来发起毕业审查，要调整规则请给同一专业年级另建一个版本。'}
            },
            PUBLISH_PERMISSION = 'school.student.graduation.plan-publish',
            CHECK_PERMISSION = 'school.student.graduation.check';

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        function can(code) {
            return !!(window.AppPermissions && window.AppPermissions.can(code));
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(String(value)) : '—';
        }

        // 学分与分数的显示口径：整数不带小数点，小数最多两位（与判定文案同源）
        function numberText(value) {
            var num = Number(value);

            if (value === null || value === undefined || isNaN(num)) {
                return '—';
            }
            return String(Math.round(num * 100) / 100);
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function statusLabel(map, value) {
            return map[value] ? map[value].text : value;
        }

        function tagRenderer(map) {
            return function (value) {
                var known = map[value];

                return '<span class="hui-tag ' + (known ? known.cls : 'hui-tag-off') + '">' +
                    Ext.String.htmlEncode(known ? known.text : (value || '—')) + '</span>';
            };
        }

        //#region 候选池
        function fetchBySchool(cache, path, schoolId) {
            if (cache[schoolId]) {
                return Promise.resolve(cache[schoolId]);
            }
            return Hui.util.Api.request({
                url: 'admin/school/' + path + '?schoolId=' + schoolId + '&pageSize=500&pageIndex=1'
            }).then(function (page) {
                cache[schoolId] = (page && page.items) || [];
                return cache[schoolId];
            });
        }

        function schoolOptions() {
            return schoolCandidates;
        }

        function blankOptions(label) {
            return [{value: '', text: label}];
        }

        function majorOptions(schoolId, withBlank) {
            var list = withBlank ? blankOptions('全部专业') : [];

            Ext.each(majorsBySchool[schoolId] || [], function (item) {
                list.push({value: item.id, text: item.code + '　' + item.name + (item.enabled ? '' : '（停用）')});
            });
            return list;
        }

        function gradeOptions(schoolId, withBlank) {
            var list = withBlank ? blankOptions('全部年级') : [];

            Ext.each(gradesBySchool[schoolId] || [], function (item) {
                list.push({value: item.id, text: item.code + '　' + item.name + (item.enabled ? '' : '（停用）')});
            });
            return list;
        }

        function courseOptions(schoolId) {
            var list = [];

            Ext.each(coursesBySchool[schoolId] || [], function (item) {
                list.push({value: item.id, text: item.code + '　' + item.name + '（' + numberText(item.credits) + ' 学分）' +
                    (item.enabled ? '' : '　（停用）')});
            });
            return list;
        }

        // 下拉候选带停用标记：Core 只在保存时校验启用，读取端照旧列出，选错会被服务端拒但先让人看得见
        function studentOptions(schoolId, withBlank) {
            var list = withBlank ? blankOptions('全部学生') : [];

            Ext.each(studentsBySchool[schoolId] || [], function (item) {
                list.push({value: item.id, text: item.name + '（' + item.studentNo + '）' +
                    (item.status === 'ACTIVE' ? '' : '　' + statusLabel(studentStatusMap, item.status))});
            });
            return list;
        }

        function planOptionText(item) {
            return 'V' + item.versionNo + '　' + item.majorName + ' / ' + item.gradeName +
                (item.majorCode ? '（' + item.majorCode + '）' : '');
        }

        // 候选投影带 status（Core `20261014-102000` 补的字段），所以一校一次拉全量，本地分两个池子用：
        // 查询条按方案过滤要含草稿（草稿方案也可能被用户挑出来确认没有结果行），发起审查只给已发布。
        function planFilterOptions(schoolId) {
            var list = blankOptions('全部方案');

            Ext.each(plansBySchool[schoolId] || [], function (item) {
                list.push({value: item.id, text: planOptionText(item)});
            });
            return list;
        }

        function publishedPlanOptions(schoolId) {
            var list = [];

            Ext.each(plansBySchool[schoolId] || [], function (item) {
                if (item.status === 'PUBLISHED') {
                    list.push({value: item.id, text: planOptionText(item)});
                }
            });
            return list;
        }

        function fetchPlanOptions(schoolId) {
            if (plansBySchool[schoolId]) {
                return Promise.resolve(plansBySchool[schoolId]);
            }
            return Hui.util.Api.request({
                url: 'admin/school/training-plans/options?schoolId=' + schoolId + '&pageSize=500&pageIndex=1'
            }).then(function (page) {
                plansBySchool[schoolId] = (page && page.items) || [];
                return plansBySchool[schoolId];
            });
        }

        function courseOf(schoolId, courseId) {
            var found = null;

            Ext.each(coursesBySchool[schoolId] || [], function (item) {
                if (item.id === courseId) {
                    found = item;
                    return false;
                }
                return true;
            });
            return found;
        }

        function loadSources() {
            return Hui.util.Api.request({
                url: 'admin/school/org/schools?pageSize=500&pageIndex=1'
            }).then(function (page) {
                schoolCandidates = [{value: '', text: '请选择学校'}];
                Ext.each((page && page.items) || [], function (item) {
                    schoolCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                });
                P_S_School.getStore().loadData(schoolCandidates, false);
                pf_school.getStore().loadData(schoolCandidates.slice(1), false);
                C_S_School.getStore().loadData(schoolCandidates, false);
            }).catch(function (error) {
                Ext.toast((error && error.title) || '学校候选加载失败');
            });
        }
        //#endregion

        //#region 方案查询条
        var P_S_School = Ext.create('Ext.form.field.ComboBox', {
                store: {fields: ['value', 'text'], data: [{value: '', text: '请选择学校'}]},
                fieldLabel: '学校', labelWidth: 48, width: 210, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value'
            }),
            P_S_Major = Ext.create('Ext.form.field.ComboBox', {
                store: {fields: ['value', 'text'], data: blankOptions('全部专业')},
                fieldLabel: '专业', labelWidth: 48, width: 220, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value'
            }),
            P_S_Grade = Ext.create('Ext.form.field.ComboBox', {
                store: {fields: ['value', 'text'], data: blankOptions('全部年级')},
                fieldLabel: '年级', labelWidth: 48, width: 190, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value'
            }),
            P_S_Status = Ext.create('Ext.form.field.ComboBox', {
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'DRAFT', text: '草稿 DRAFT'},
                        {value: 'PUBLISHED', text: '已发布 PUBLISHED'}]
                },
                fieldLabel: '状态', labelWidth: 48, width: 170, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value'
            });

        P_S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            P_S_Major.setValue('');
            P_S_Grade.setValue('');
            P_S_Major.getStore().loadData(blankOptions('全部专业'));
            P_S_Grade.getStore().loadData(blankOptions('全部年级'));
            if (!schoolId) {
                return;
            }
            fetchBySchool(majorsBySchool, 'academic/majors', schoolId).then(function () {
                P_S_Major.getStore().loadData(majorOptions(schoolId, true), false);
            });
            fetchBySchool(gradesBySchool, 'academic/grades', schoolId).then(function () {
                P_S_Grade.getStore().loadData(gradeOptions(schoolId, true), false);
            });
        });

        function GetPlanSearch() {
            return {
                schoolId: P_S_School.getValue() || '',
                majorId: P_S_Major.getValue() || '',
                gradeId: P_S_Grade.getValue() || '',
                status: P_S_Status.getValue() || ''
            };
        }
        //#endregion

        //#region 方案主表
        var pLoadError = Ext.create('Ext.Component', {
                cls: 'hui-load-error',
                hidden: true,
                margin: '0 0 12',
                listeners: {
                    element: 'el',
                    click: function (event, target) {
                        if (target && target.getAttribute('data-action') === 'retry') {
                            event.preventDefault();
                            ReloadPlanGrid();
                        }
                    }
                }
            }),
            p_store = Ext.create('Ext.data.JsonStore', {
                pageSize: 100,
                fields: ['id', 'schoolId', 'majorId', 'majorName', 'gradeId', 'gradeName', 'versionNo',
                    'requiredCredits', 'passScore', 'status', 'revision', 'publishedAt', 'createdAt'],
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl('admin/school/training-plans'),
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
                        Ext.apply(store.proxy.extraParams, GetPlanSearch());
                    },
                    load: function (store, records, successful, operation) {
                        var error;

                        if (successful) {
                            pLoadError.setHidden(true);
                            return;
                        }
                        error = Hui.util.Api.buildError(operation);
                        pLoadError.setHtml('<i class="x-fa fa-triangle-exclamation"></i>' +
                            Ext.String.htmlEncode(error.title || '请求失败 (' + error.status + ')') +
                            (error.traceId ? ' · traceId ' + Ext.String.htmlEncode(error.traceId) : '') +
                            '<a class="hui-link" href="#" data-action="retry">重试</a>');
                        pLoadError.setHidden(false);
                    }
                }
            });

        function planActionText(value, meta, record) {
            var gate = planGates[record.get('status')] || planGates.NEW,
                links = ['<a class="hui-link" data-act="open">打开</a>'];

            if (gate.write) {
                links.push('<a class="hui-link" data-act="edit">编辑</a>');
                links.push('<a class="hui-link" data-act="publish">发布</a>');
            }
            return links.join('<span class="hui-col-sep">|</span>');
        }

        var p_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'graduation_plan_grid'}],
            store: p_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '请先选择学校后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '专业', dataIndex: 'majorName', width: 180, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {
                text: '年级', dataIndex: 'gradeName', width: 120, renderer: textOrDash
            }, {
                text: '版本号', dataIndex: 'versionNo', width: 80, align: 'center',
                renderer: function (value) {
                    return 'V' + Ext.String.htmlEncode(String(value));
                }
            }, {
                text: '毕业总学分', dataIndex: 'requiredCredits', width: 110, align: 'right',
                renderer: numberText
            }, {
                text: '及格线', dataIndex: 'passScore', width: 90, align: 'right',
                renderer: numberText
            }, {
                text: '发布时间', dataIndex: 'publishedAt', width: 140, renderer: timeText
            }, {
                text: '创建时间', dataIndex: 'createdAt', width: 140, renderer: timeText
            }, {
                text: '状态', dataIndex: 'status', width: 120, renderer: tagRenderer(planStatusMap)
            }, {
                text: '操作', width: 160, menuDisabled: true, renderer: planActionText
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 方案单据（单头 + 可编辑课程明细）
        var pf_school = Ext.create('Ext.form.field.ComboBox', {
                fieldLabel: '学校', columnWidth: 0.25, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择学校',
                store: {fields: ['value', 'text'], data: []}
            }),
            pf_major = Ext.create('Ext.form.field.ComboBox', {
                fieldLabel: '专业', columnWidth: 0.25, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择专业',
                store: {fields: ['value', 'text'], data: []}
            }),
            pf_grade = Ext.create('Ext.form.field.ComboBox', {
                fieldLabel: '年级', columnWidth: 0.25, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择年级',
                store: {fields: ['value', 'text'], data: []}
            }),
            pf_version = Ext.create('Ext.form.field.Number', {
                fieldLabel: '版本号', columnWidth: 0.25, minValue: 1, maxValue: 9999, decimalPrecision: 0,
                allowBlank: false, blankText: '请填写版本号'
            }),
            pf_credits = Ext.create('Ext.form.field.Number', {
                fieldLabel: '毕业总学分', columnWidth: 0.25, minValue: 0.01, maxValue: 99999.99,
                decimalPrecision: 2, allowBlank: false, blankText: '请填写毕业总学分'
            }),
            pf_pass = Ext.create('Ext.form.field.Number', {
                fieldLabel: '课程及格线', columnWidth: 0.25, minValue: 1, maxValue: 100, decimalPrecision: 2,
                allowBlank: false, blankText: '请填写课程及格线',
                validator: function (value) {
                    return value > 0 && value <= 100 ? true : '课程及格线要在 0 到 100 分之间';
                }
            }),
            pf_status = Ext.create('Ext.form.field.Display', {fieldLabel: '状态', columnWidth: 0.25}),
            pf_revision = Ext.create('Ext.form.field.Display', {fieldLabel: '已修改次数', columnWidth: 0.25}),
            pf_publishedAt = Ext.create('Ext.form.field.Display', {fieldLabel: '发布时间', columnWidth: 0.25}),
            pf_createdAt = Ext.create('Ext.form.field.Display', {fieldLabel: '创建时间', columnWidth: 0.25}),
            pf_note = Ext.create('Ext.form.field.Display', {
                fieldLabel: '这一步在做什么', columnWidth: 1, cls: 'hui-cell-sub'
            }),
            pf_editable = [pf_major, pf_grade, pf_credits, pf_pass],
            pf_form = Ext.create('Ext.form.Panel', {
                border: false,
                bodyPadding: '12 12 0',
                defaults: {msgTarget: 'under'},
                layout: 'column',
                items: [{
                    layout: 'column',
                    border: false,
                    columnWidth: 1,
                    defaults: {labelWidth: 92, msgTarget: 'under'},
                    items: [pf_school, pf_major, pf_grade, pf_version, pf_credits, pf_pass,
                        pf_status, pf_revision, pf_publishedAt, pf_createdAt, pf_note]
                }]
            });

        // 明细行：课程从本校候选里选，最低学分可改；课程学分是只读回显，来自候选池而不是提交值
        var pi_store = Ext.create('Ext.data.JsonStore', {
                fields: ['courseId', 'courseCode', 'courseName', 'courseCredits', 'required', 'minCredits']
            }),
            pi_courseCombo = Ext.create('Ext.form.field.ComboBox', {
                store: {fields: ['value', 'text'], data: []},
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                typeAhead: false
            }),
            pi_required = Ext.create('Ext.grid.column.Check', {
                text: '必修', dataIndex: 'required', width: 70, align: 'center'
            });

        function courseCellText(value, meta, record) {
            var label = record.get('courseName') ||
                (record.get('courseId') ? String(record.get('courseId')).slice(0, 8) : '');

            return label ? Ext.String.htmlEncode((record.get('courseCode') ? record.get('courseCode') + '　' : '') + label) : '—';
        }

        var pi_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            flex: 1,
            store: pi_store,
            plugins: [{ptype: 'cellediting', clicksToEdit: 1}],
            viewConfig: {
                deferEmptyText: false,
                emptyText: '点"加一行"把培养方案要求的课程列进来',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '课程', dataIndex: 'courseId', width: 280, editor: pi_courseCombo,
                renderer: courseCellText
            }, {
                text: '课程学分', dataIndex: 'courseCredits', width: 90, align: 'right',
                renderer: numberText
            }, pi_required, {
                text: '最低学分', dataIndex: 'minCredits', width: 110, align: 'right',
                editor: {xtype: 'numberfield', minValue: 0.01, maxValue: 999.99, decimalPrecision: 2, allowBlank: false},
                renderer: numberText
            }]
        });

        // 已发布方案要把三个编辑入口一起拦下：单元格编辑、必修勾选、表头一键全选。
        // Check 列的 disabled 会去取尚未渲染的 grid el，所以走 beforecheckchange 这类事件取消，不碰 disabled。
        function planWritable() {
            return (planGates[p_current ? p_current.status : 'NEW'] || planGates.NEW).write;
        }

        pi_grid.on('beforeedit', function (editor, context) {
            return planWritable();
        });
        pi_required.on('beforecheckchange', function (column, recordIndex, checked, record) {
            return planWritable();
        });
        pi_required.on('beforeheadercheckchange', function () {
            return planWritable();
        });

        pi_grid.on('edit', function (editor, context) {
            var course = courseOf(p_current ? p_current.schoolId : P_S_School.getValue(), context.value);

            if (context.field !== 'courseId') {
                return;
            }
            context.record.set('courseCode', course ? course.code : '');
            context.record.set('courseName', course ? course.name : '');
            context.record.set('courseCredits', course ? course.credits : null);
            if (course && Number(context.record.get('minCredits')) > Number(course.credits)) {
                context.record.set('minCredits', course.credits);
            }
            pi_grid.getView().refresh();
        });

        function addPlanLine() {
            pi_store.add({courseId: null, courseCode: '', courseName: '', courseCredits: null,
                required: true, minCredits: 1});
        }

        function removePlanLines() {
            var selected = pi_grid.getSelectionModel().getSelection();

            if (!selected.length) {
                Ext.toast('先勾选要删除的课程行');
                return;
            }
            pi_store.remove(selected);
        }

        var pSave = Ext.create('Ext.button.Button', {
                text: '保存草稿', iconCls: 'x-fa fa-save', ui: 'default-toolbar',
                handler: function () {
                    savePlan();
                }
            }),
            pPublish = Ext.create('Ext.button.Button', {
                text: '发布', iconCls: 'x-fa fa-upload', ui: 'default-toolbar',
                handler: function () {
                    publishPlan();
                }
            }),
            pRefresh = Ext.create('Ext.button.Button', {
                text: '重新读取', iconCls: 'x-fa fa-refresh', ui: 'default-toolbar',
                hidden: true,
                handler: function () {
                    if (p_current) {
                        loadPlanDetail(p_current.id, p_current.schoolId);
                    }
                }
            }),
            pBack = Ext.create('Ext.button.Button', {
                text: '返回列表', iconCls: 'x-fa fa-list', ui: 'default-toolbar', handler: backToPlanList
            }),
            pCrumbCurrent = Ext.create('Ext.Component', {cls: 'hui-crumb-current', html: '培养方案'}),
            pCrumbList = Ext.create('Ext.Component', {
                cls: 'hui-crumb-item', html: '培养方案',
                listeners: {element: 'el', click: backToPlanList}
            }),
            pCrumbBar = Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-page-crumb', height: 32, padding: '0 6', hidden: true,
                items: [pCrumbList, {xtype: 'component', cls: 'hui-crumb-sep', html: '/'}, pCrumbCurrent, '->']
            }),
            piSectionTitle = Ext.create('Ext.Component', {
                cls: 'hui-cell-sub', style: 'padding: 6px 0 0 12px;',
                html: '课程明细：必修课程必须全部通过，选修与必修一起决定可取得学分上限。'
            });

        pf_school.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            pf_major.setValue('');
            pf_grade.setValue('');
            pf_major.getStore().loadData([]);
            pf_grade.getStore().loadData([]);
            pi_courseCombo.getStore().loadData([]);
            if (!schoolId) {
                return;
            }
            fetchCandidates(schoolId).then(function () {
                pf_major.getStore().loadData(majorOptions(schoolId, false), false);
                pf_grade.getStore().loadData(gradeOptions(schoolId, false), false);
                pi_courseCombo.getStore().loadData(courseOptions(schoolId), false);
            });
        });

        function fetchCandidates(schoolId) {
            return Promise.all([
                fetchBySchool(majorsBySchool, 'academic/majors', schoolId),
                fetchBySchool(gradesBySchool, 'academic/grades', schoolId),
                fetchBySchool(coursesBySchool, 'academic/courses', schoolId)
            ]);
        }

        function applyPlanState(state) {
            var gate = planGates[state] || planGates.NEW;

            pf_school.setReadOnly(state !== 'NEW');
            pf_version.setReadOnly(state !== 'NEW');
            Ext.each(pf_editable, function (field) {
                field.setReadOnly(!gate.write);
            });
            piAdd.setHidden(!gate.write);
            piRemove.setHidden(!gate.write);
            pSave.setHidden(!gate.save);
            pSave.setText(gate.save || '保存草稿');
            pPublish.setHidden(!gate.publish);
            pPublish.setDisabled(gate.publish && !can(PUBLISH_PERMISSION));
            pRefresh.setHidden(state === 'NEW');
            pf_note.setValue(state === 'NEW' ? gate.note
                : '当前状态' + statusLabel(planStatusMap, state) + '（' + state + '）。' + gate.note);
        }

        function planHeadOf(dto) {
            return dto.majorName + ' / ' + dto.gradeName + ' V' + dto.versionNo;
        }

        function fillPlanBlank() {
            var schoolId = P_S_School.getValue();

            p_current = null;
            pf_form.getForm().reset();
            pf_school.getStore().loadData(schoolOptions().slice(1), false);
            if (schoolId) {
                pf_school.setValue(schoolId);
                fetchCandidates(schoolId).then(function () {
                    pf_major.getStore().loadData(majorOptions(schoolId, false), false);
                    pf_grade.getStore().loadData(gradeOptions(schoolId, false), false);
                    pi_courseCombo.getStore().loadData(courseOptions(schoolId), false);
                });
            } else {
                pf_major.getStore().loadData([]);
                pf_grade.getStore().loadData([]);
                pi_courseCombo.getStore().loadData([]);
            }
            pf_version.setValue(1);
            pf_credits.setValue(10);
            pf_pass.setValue(60);
            pf_status.setRawValue('草稿（未发布）');
            pf_revision.setRawValue('—');
            pf_publishedAt.setRawValue('—');
            pf_createdAt.setRawValue('—');
            pi_store.removeAll();
            applyPlanState('NEW');
            pCrumbCurrent.setHtml('新增培养方案');
        }

        function fillPlanDetail(dto) {
            var schoolId = dto.schoolId;

            p_current = dto;
            pf_school.getStore().loadData(schoolOptions().slice(1), false);
            pf_school.setValue(schoolId);
            fetchCandidates(schoolId).then(function () {
                pf_major.getStore().loadData(majorOptions(schoolId, false), false);
                pf_grade.getStore().loadData(gradeOptions(schoolId, false), false);
                pi_courseCombo.getStore().loadData(courseOptions(schoolId), false);
                pf_major.setValue(dto.majorId);
                pf_grade.setValue(dto.gradeId);
            });
            pf_version.setValue(dto.versionNo);
            pf_credits.setValue(dto.requiredCredits);
            pf_pass.setValue(dto.passScore);
            pf_status.setRawValue(statusLabel(planStatusMap, dto.status) + '（' + dto.status + '）');
            pf_revision.setRawValue('R' + dto.revision);
            pf_publishedAt.setRawValue(timeText(dto.publishedAt));
            pf_createdAt.setRawValue(timeText(dto.createdAt));
            pi_store.loadData((dto.items || []).map(function (item) {
                return {courseId: item.courseId, courseCode: item.courseCode, courseName: item.courseName,
                    courseCredits: item.courseCredits, required: item.required, minCredits: item.minCredits};
            }));
            applyPlanState(dto.status);
            pCrumbCurrent.setHtml(Ext.String.htmlEncode(planHeadOf(dto)));
        }

        function loadPlanDetail(id, schoolId) {
            return Hui.util.Api.request({
                url: 'admin/school/training-plans/' + id + '?schoolId=' + schoolId
            }).then(function (dto) {
                fillPlanDetail(dto);
                return dto;
            }).catch(function (error) {
                Ext.toast((error && error.title) || '读取失败 (' + error.status + ')');
            });
        }

        // 提交前先拦一遍本地算得出的规则（重复课程、最低学分越界、两条学分聚合），文案与服务端一致；
        // 专业/年级/课程是否仍在本校且启用这类只有服务端知道的判定，交给 403 原文回显。
        function validatePlanPayload(items, requiredCredits, schoolId) {
            var seen = {},
                requiredSum = 0,
                availableSum = 0,
                message = null;

            if (!items.length) {
                return '请至少列入一门课程。';
            }
            Ext.each(items, function (item) {
                var course = courseOf(schoolId, item.courseId);

                if (!item.courseId) {
                    message = '每行都要选定课程。';
                    return false;
                }
                if (seen[item.courseId]) {
                    message = '培养方案课程不能重复。';
                    return false;
                }
                seen[item.courseId] = true;
                if (!(Number(item.minCredits) > 0)) {
                    message = '课程最低学分必须大于 0 且不能超过课程学分。';
                    return false;
                }
                if (course && Number(item.minCredits) > Number(course.credits)) {
                    message = '课程最低学分必须大于 0 且不能超过课程学分。';
                    return false;
                }
                if (item.required) {
                    requiredSum += Number(item.minCredits);
                }
                if (course) {
                    availableSum += Number(course.credits);
                }
                return true;
            });
            if (message) {
                return message;
            }
            if (requiredSum > requiredCredits) {
                return '毕业总学分不能低于必修课程最低学分合计。';
            }
            if (availableSum && requiredCredits > availableSum) {
                return '毕业总学分不能超过培养方案课程可取得学分合计。';
            }
            return null;
        }

        function savePlan() {
            var isNew = !p_current,
                record = p_current,
                schoolId = pf_school.getValue(),
                payload = {
                    // 新增与编辑共用 save 端点：服务端按 body.id 分流，id 传空串会被 MVC 判成无效
                    id: isNew ? null : record.id,
                    schoolId: schoolId,
                    majorId: pf_major.getValue(),
                    gradeId: pf_grade.getValue(),
                    versionNo: Number(pf_version.getValue()),
                    requiredCredits: Number(pf_credits.getValue()),
                    passScore: Number(pf_pass.getValue()),
                    items: pi_store.getRange().map(function (line) {
                        return {courseId: line.get('courseId'), required: line.get('required') !== false,
                            minCredits: Number(line.get('minCredits'))};
                    })
                },
                invalid;

            if (!pf_form.getForm().isValid()) {
                Ext.toast('先把单头里标红的项填完整');
                return;
            }
            invalid = validatePlanPayload(payload.items, payload.requiredCredits, schoolId);
            if (invalid) {
                Ext.toast(invalid);
                return;
            }
            if (!isNew) {
                payload.expectedRevision = record.revision;
            }
            pSave.setDisabled(true).setText('正在保存...');
            Hui.util.Api.request({
                url: 'admin/school/training-plans/save',
                method: 'POST',
                data: payload
            }).then(function (savedId) {
                Ext.toast(isNew ? '已创建草稿，发布后才能用来发起毕业审查' : '已保存修改');
                pSave.setDisabled(false);
                afterPlanMutation(savedId, schoolId);
            }).catch(function (error) {
                pSave.setDisabled(false).setText(isNew ? '保存草稿' : '保存修改');
                Ext.toast((error && error.title) || '保存失败 (' + error.status + ')');
            });
        }

        // 发布没有原因字段，出参也恒为空，服务端不区分"这次发布的"与"同命令之前发过的"，提示因此统一措辞
        function publishPlan() {
            var target = p_current;

            if (!target) {
                Ext.toast('请先保存草稿再发布');
                return;
            }
            Ext.Msg.confirm('确认发布',
                '发布后这份方案就冻结了：专业、年级、版本号、及格线与学分都不能再改，只能给同一专业年级另建新版本。',
                function (choice) {
                    var button;

                    if (choice !== 'yes') {
                        return;
                    }
                    button = pPublish;
                    button.setDisabled(true).setText('正在发布...');
                    Hui.util.Api.request({
                        url: 'admin/school/training-plans/' + target.id + '/publish',
                        method: 'POST',
                        data: {schoolId: target.schoolId, commandId: newGuid(), expectedRevision: target.revision}
                    }).then(function () {
                        Ext.toast('已发布，现在可以拿它发起毕业审查');
                        button.setDisabled(false).setText('发布');
                        afterPlanMutation(target.id, target.schoolId);
                    }).catch(function (error) {
                        button.setDisabled(false).setText('发布');
                        Ext.toast((error && error.title) || '发布失败 (' + error.status + ')');
                    });
                });
        }

        // 方案候选池要作废重取：刚发布的那一份得立刻出现在审查查询条与发起审查的可选方案里
        function afterPlanMutation(id, schoolId) {
            var checkSchoolId = C_S_School.getValue();

            plansBySchool = {};
            ReloadPlanGrid();
            loadPlanDetail(id, schoolId);
            if (checkSchoolId) {
                fetchPlanOptions(checkSchoolId).then(function () {
                    C_S_Plan.getStore().loadData(planFilterOptions(checkSchoolId), false);
                });
            }
        }

        var pDetailCard = null,
            p_current = null,
            p_listCard, p_cardContainer,
            piAdd = Ext.create('Ext.button.Button', {
                text: '加一行', iconCls: 'x-fa fa-plus', ui: 'default-toolbar', handler: addPlanLine
            }),
            piRemove = Ext.create('Ext.button.Button', {
                text: '删除行', iconCls: 'x-fa fa-minus', ui: 'default-toolbar', handler: removePlanLines
            });

        function ensurePlanCard() {
            if (pDetailCard) {
                return pDetailCard;
            }
            pDetailCard = Ext.create('Ext.panel.Panel', {
                scrollable: true,
                bodyPadding: '0 0 8',
                items: [{
                    xtype: 'panel',
                    ui: 'light',
                    collapsible: true,
                    height: 300,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">方案单头</div>',
                        style: 'background-color: #F5F5F5;cursor: pointer;' +
                            'border-bottom-width: 2px !important;border-bottom-style: solid !important;border-bottom-color: #E1E1E1 !important;',
                        listeners: {
                            click: function (header) {
                                header.up('panel').toggleCollapse();
                            }
                        }
                    },
                    padding: 0,
                    margin: '12 12 0',
                    style: 'border: 2px solid #DFDFDF;border-radius: 10px;',
                    layout: 'fit',
                    items: [pf_form]
                }, {
                    xtype: 'panel',
                    ui: 'light',
                    collapsible: true,
                    height: 320,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">课程明细</div>',
                        style: 'background-color: #F5F5F5;cursor: pointer;' +
                            'border-bottom-width: 2px !important;border-bottom-style: solid !important;border-bottom-color: #E1E1E1 !important;',
                        listeners: {
                            click: function (header) {
                                header.up('panel').toggleCollapse();
                            }
                        }
                    },
                    padding: 0,
                    margin: '20 12 0',
                    style: 'border: 2px solid #DFDFDF;border-radius: 10px;',
                    layout: {type: 'vbox', align: 'stretch'},
                    items: [piSectionTitle, pi_grid],
                    dockedItems: [{
                        xtype: 'toolbar',
                        dock: 'top',
                        ui: 'transparent',
                        cls: 'hui-action-toolbar',
                        items: [piAdd, piRemove, '->']
                    }]
                }],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'bottom',
                    cls: 'hui-action-toolbar',
                    items: ['->', pBack, pRefresh, '-', pSave, pPublish]
                }]
            });
            p_cardContainer.add(pDetailCard);
            return pDetailCard;
        }

        function openPlanDetail(record) {
            ensurePlanCard();
            pCrumbBar.setHidden(false);
            p_cardContainer.setActiveItem(pDetailCard);
            if (record) {
                loadPlanDetail(record.get('id'), record.get('schoolId'));
            } else {
                fillPlanBlank();
            }
        }

        function backToPlanList() {
            pCrumbBar.setHidden(true);
            p_cardContainer.setActiveItem(p_listCard);
        }
        //#endregion

        //#region 审查查询条
        var C_S_School = Ext.create('Ext.form.field.ComboBox', {
                store: {fields: ['value', 'text'], data: [{value: '', text: '请选择学校'}]},
                fieldLabel: '学校', labelWidth: 48, width: 210, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value'
            }),
            C_S_Plan = Ext.create('Ext.form.field.ComboBox', {
                store: {fields: ['value', 'text'], data: blankOptions('全部方案')},
                fieldLabel: '方案', labelWidth: 48, width: 260, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value'
            }),
            C_S_Student = Ext.create('Ext.form.field.ComboBox', {
                store: {fields: ['value', 'text'], data: blankOptions('全部学生')},
                fieldLabel: '学生', labelWidth: 48, width: 220, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value'
            }),
            C_S_Result = Ext.create('Ext.form.field.ComboBox', {
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部结果'}, {value: 'PASS', text: '符合毕业条件 PASS'},
                        {value: 'FAIL', text: '不符合毕业条件 FAIL'},
                        {value: 'MANUAL_REVIEW', text: '需人工复核 MANUAL_REVIEW'}]
                },
                fieldLabel: '结果', labelWidth: 48, width: 190, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value'
            });

        C_S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            C_S_Plan.setValue('');
            C_S_Student.setValue('');
            C_S_Plan.getStore().loadData(blankOptions('全部方案'));
            C_S_Student.getStore().loadData(blankOptions('全部学生'));
            if (!schoolId) {
                return;
            }
            fetchBySchool(studentsBySchool, 'people/students', schoolId).then(function () {
                C_S_Student.getStore().loadData(studentOptions(schoolId, true), false);
            });
            fetchPlanOptions(schoolId).then(function () {
                C_S_Plan.getStore().loadData(planFilterOptions(schoolId), false);
            });
        });

        function GetCheckSearch() {
            return {
                schoolId: C_S_School.getValue() || '',
                trainingPlanId: C_S_Plan.getValue() || '',
                studentId: C_S_Student.getValue() || '',
                result: C_S_Result.getValue() || ''
            };
        }
        //#endregion

        //#region 审查主表
        var cLoadError = Ext.create('Ext.Component', {
                cls: 'hui-load-error',
                hidden: true,
                margin: '0 0 12',
                listeners: {
                    element: 'el',
                    click: function (event, target) {
                        if (target && target.getAttribute('data-action') === 'retry') {
                            event.preventDefault();
                            ReloadCheckGrid();
                        }
                    }
                }
            }),
            c_store = Ext.create('Ext.data.JsonStore', {
                pageSize: 100,
                fields: ['id', 'schoolId', 'studentId', 'studentNo', 'studentName', 'trainingPlanId',
                    'trainingPlanLabel', 'trainingPlanVersion', 'ruleVersion', 'result', 'issues', 'checkedAt'],
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl('admin/school/graduation-checks'),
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
                        Ext.apply(store.proxy.extraParams, GetCheckSearch());
                    },
                    load: function (store, records, successful, operation) {
                        var error;

                        if (successful) {
                            cLoadError.setHidden(true);
                            return;
                        }
                        error = Hui.util.Api.buildError(operation);
                        cLoadError.setHtml('<i class="x-fa fa-triangle-exclamation"></i>' +
                            Ext.String.htmlEncode(error.title || '请求失败 (' + error.status + ')') +
                            (error.traceId ? ' · traceId ' + Ext.String.htmlEncode(error.traceId) : '') +
                            '<a class="hui-link" href="#" data-action="retry">重试</a>');
                        cLoadError.setHidden(false);
                    }
                }
            });

        function issueCountText(value) {
            var count = value && value.length ? value.length : 0;

            return count ? String(count) + ' 条' : '无';
        }

        var c_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'graduation_check_grid'}],
            store: c_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '请先选择学校后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '学号', dataIndex: 'studentNo', width: 120, renderer: textOrDash
            }, {
                text: '学生', dataIndex: 'studentName', width: 110, renderer: textOrDash
            }, {
                text: '培养方案', dataIndex: 'trainingPlanLabel', flex: 1,
                renderer: function (value) {
                    // 方案的专业或年级被删掉时服务端保留整行、label 给空串，这里如实显示成占位符
                    return value ? Hui.util.GridCrud.qtipOf(textOrDash)(value) :
                        '<span class="hui-cell-sub">（方案已不可用）</span>';
                }
            }, {
                text: '方案版本', dataIndex: 'trainingPlanVersion', width: 90, align: 'center',
                renderer: function (value) {
                    return 'V' + Ext.String.htmlEncode(String(value));
                }
            }, {
                text: '判定结果', dataIndex: 'result', width: 140, renderer: tagRenderer(checkResultMap)
            }, {
                text: '问题', dataIndex: 'issues', width: 80, align: 'right', renderer: issueCountText
            }, {
                text: '规则版本', dataIndex: 'ruleVersion', width: 130, renderer: textOrDash
            }, {
                text: '审查时间', dataIndex: 'checkedAt', width: 140, renderer: timeText
            }, {
                text: '操作', width: 80, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="open">详情</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 审查单据（只读单头 + 问题清单）
        var cf_student = Ext.create('Ext.form.field.Display', {fieldLabel: '学生', columnWidth: 0.25}),
            cf_plan = Ext.create('Ext.form.field.Display', {fieldLabel: '培养方案', columnWidth: 0.5}),
            cf_planVersion = Ext.create('Ext.form.field.Display', {fieldLabel: '方案版本', columnWidth: 0.25}),
            cf_result = Ext.create('Ext.form.field.Display', {fieldLabel: '判定结果', columnWidth: 0.25}),
            cf_rule = Ext.create('Ext.form.field.Display', {fieldLabel: '规则版本', columnWidth: 0.25}),
            cf_checkedAt = Ext.create('Ext.form.field.Display', {fieldLabel: '审查时间', columnWidth: 0.25}),
            cf_note = Ext.create('Ext.form.field.Display', {
                fieldLabel: '结果怎么读', columnWidth: 1, cls: 'hui-cell-sub'
            }),
            cf_form = Ext.create('Ext.form.Panel', {
                border: false,
                bodyPadding: '12 12 0',
                layout: 'column',
                defaults: {labelWidth: 84},
                items: [{
                    layout: 'column',
                    border: false,
                    columnWidth: 1,
                    defaults: {labelWidth: 84},
                    items: [cf_student, cf_plan, cf_planVersion, cf_result, cf_rule, cf_checkedAt, cf_note]
                }]
            }),
            ci_store = Ext.create('Ext.data.JsonStore', {
                fields: ['code', 'message', 'courseId']
            }),
            ci_grid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: ci_store,
                sortableColumns: false,
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '没有问题：这一条判定没有拦下任何项',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '类别', dataIndex: 'code', width: 150,
                    renderer: function (value) {
                        var known = issueMap[value];

                        return '<span class="hui-tag ' + (known ? known.cls : 'hui-tag-off') + '">' +
                            Ext.String.htmlEncode(known ? known.text : (value || '—')) + '</span>';
                    }
                }, {
                    text: '说明', dataIndex: 'message', flex: 1,
                    renderer: Hui.util.GridCrud.qtipOf(textOrDash)
                }]
            }),
            cRefresh = Ext.create('Ext.button.Button', {
                text: '重新读取', iconCls: 'x-fa fa-refresh', ui: 'default-toolbar',
                handler: function () {
                    if (c_current) {
                        loadCheckDetail(c_current.id, c_current.schoolId);
                    }
                }
            }),
            cBack = Ext.create('Ext.button.Button', {
                text: '返回列表', iconCls: 'x-fa fa-list', ui: 'default-toolbar', handler: backToCheckList
            }),
            cCrumbCurrent = Ext.create('Ext.Component', {cls: 'hui-crumb-current', html: '毕业审查详情'}),
            cCrumbList = Ext.create('Ext.Component', {
                cls: 'hui-crumb-item', html: '毕业审查',
                listeners: {element: 'el', click: backToCheckList}
            }),
            cCrumbBar = Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-page-crumb', height: 32, padding: '0 6', hidden: true,
                items: [cCrumbList, {xtype: 'component', cls: 'hui-crumb-sep', html: '/'}, cCrumbCurrent, '->']
            }),
            ciSectionTitle = Ext.create('Ext.Component', {
                cls: 'hui-cell-sub', style: 'padding: 6px 0 0 12px;',
                html: '问题清单是审查当时的结论，事后补录成绩不会改写这一条记录。'
            }),
            cDetailCard = null,
            c_current = null,
            c_listCard, c_cardContainer;

        function checkNoteOf(dto) {
            if (dto.result === 'MANUAL_REVIEW') {
                return '判定结果：需人工复核。这个学生的专业或年级与方案不是同一套，下面的问题只作参考，不能作为放行依据。';
            }
            if (dto.result === 'PASS') {
                return '判定结果：符合毕业条件。必修全部通过且已取得学分达到方案要求。';
            }
            return '判定结果：不符合毕业条件。按下面的问题逐条处理后可以重新发起一次审查，历史这条会保留。';
        }

        function fillCheckDetail(dto) {
            c_current = dto;
            cf_student.setRawValue(textOrDash(dto.studentName) + '（' + textOrDash(dto.studentNo) + '）');
            cf_plan.setRawValue(dto.trainingPlanLabel ? Ext.String.htmlEncode(dto.trainingPlanLabel)
                : '（方案已不可用）');
            cf_planVersion.setRawValue('V' + dto.trainingPlanVersion);
            cf_result.setRawValue(statusLabel(checkResultMap, dto.result) + '（' + dto.result + '）');
            cf_rule.setRawValue(dto.ruleVersion || '—');
            cf_checkedAt.setRawValue(timeText(dto.checkedAt));
            cf_note.setRawValue(checkNoteOf(dto));
            ci_store.loadData(dto.issues || []);
            cCrumbCurrent.setHtml(Ext.String.htmlEncode(dto.studentName + ' · ' + dto.studentNo));
        }

        function loadCheckDetail(id, schoolId) {
            return Hui.util.Api.request({
                url: 'admin/school/graduation-checks/' + id + '?schoolId=' + schoolId
            }).then(function (dto) {
                fillCheckDetail(dto);
                return dto;
            }).catch(function (error) {
                Ext.toast((error && error.title) || '读取失败 (' + error.status + ')');
            });
        }

        function ensureCheckCard() {
            if (cDetailCard) {
                return cDetailCard;
            }
            cDetailCard = Ext.create('Ext.panel.Panel', {
                scrollable: true,
                bodyPadding: '0 0 8',
                items: [{
                    xtype: 'panel',
                    ui: 'light',
                    collapsible: true,
                    height: 210,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">审查结果</div>',
                        style: 'background-color: #F5F5F5;cursor: pointer;' +
                            'border-bottom-width: 2px !important;border-bottom-style: solid !important;border-bottom-color: #E1E1E1 !important;',
                        listeners: {
                            click: function (header) {
                                header.up('panel').toggleCollapse();
                            }
                        }
                    },
                    padding: 0,
                    margin: '12 12 0',
                    style: 'border: 2px solid #DFDFDF;border-radius: 10px;',
                    layout: 'fit',
                    items: [cf_form]
                }, {
                    xtype: 'panel',
                    ui: 'light',
                    collapsible: true,
                    height: 300,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">问题清单</div>',
                        style: 'background-color: #F5F5F5;cursor: pointer;' +
                            'border-bottom-width: 2px !important;border-bottom-style: solid !important;border-bottom-color: #E1E1E1 !important;',
                        listeners: {
                            click: function (header) {
                                header.up('panel').toggleCollapse();
                            }
                        }
                    },
                    padding: 0,
                    margin: '20 12 0',
                    style: 'border: 2px solid #DFDFDF;border-radius: 10px;',
                    layout: {type: 'vbox', align: 'stretch'},
                    items: [ciSectionTitle, ci_grid]
                }],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'bottom',
                    cls: 'hui-action-toolbar',
                    items: ['->', cBack, cRefresh]
                }]
            });
            c_cardContainer.add(cDetailCard);
            return cDetailCard;
        }

        function openCheckDetail(record) {
            ensureCheckCard();
            cCrumbBar.setHidden(false);
            c_cardContainer.setActiveItem(cDetailCard);
            loadCheckDetail(record.get('id'), record.get('schoolId'));
        }

        function backToCheckList() {
            cCrumbBar.setHidden(true);
            c_cardContainer.setActiveItem(c_listCard);
        }

        //#region 发起审查
        // 每次打开重建对话框：方案与学生候选都跟着学校走，复用旧窗会把上一所学校的名单带进来
        function openRunDialog() {
            var schoolId = C_S_School.getValue(),
                dialog, planCombo, studentGrid, studentStore, runButton, hintLabel;

            if (!schoolId) {
                Ext.toast('请先在查询条里选择学校');
                return;
            }
            studentStore = Ext.create('Ext.data.JsonStore', {
                fields: ['id', 'studentNo', 'name', 'status', 'majorId', 'gradeId', 'enabled']
            });
            studentGrid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                store: studentStore,
                sortableColumns: false,
                selModel: {mode: 'MULTI'},
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '这所学校还没有学生档案',
                    stripeRows: true
                },
                columns: [{
                    text: '学号', dataIndex: 'studentNo', width: 120, renderer: textOrDash
                }, {
                    text: '姓名', dataIndex: 'name', width: 110, renderer: textOrDash
                }, {
                    text: '学籍状态', dataIndex: 'status', width: 120, renderer: tagRenderer(studentStatusMap)
                }, {
                    text: '账号', dataIndex: 'enabled', width: 90, align: 'center',
                    renderer: function (value) {
                        return value ? '<span class="hui-tag hui-tag-ok">启用</span>' :
                            '<span class="hui-tag hui-tag-off">停用</span>';
                    }
                }]
            });
            planCombo = Ext.create('Ext.form.field.ComboBox', {
                fieldLabel: '培养方案', labelWidth: 84, columnWidth: 1, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择已发布的培养方案',
                store: {fields: ['value', 'text'], data: []}
            });
            hintLabel = Ext.create('Ext.Component', {
                cls: 'hui-cell-sub', style: 'padding: 6px 0 0;',
                html: '只有已发布的培养方案可选；勾进来的学生都会各生成一条结果，' +
                    '学籍不在读或专业年级与方案不符的不会拦提交，而是判成"需人工复核"或列明问题。'
            });

            runButton = Ext.create('Ext.button.Button', {
                text: '发起审查', iconCls: 'x-fa fa-play', ui: 'default-toolbar',
                handler: function () {
                    var selected = studentGrid.getSelectionModel().getSelection(),
                        counts = {PASS: 0, FAIL: 0, MANUAL_REVIEW: 0},
                        planId = planCombo.getValue();

                    if (!planId) {
                        Ext.toast('请选择培养方案');
                        return;
                    }
                    if (!selected.length) {
                        Ext.toast('先勾选要审查的学生');
                        return;
                    }
                    runButton.setDisabled(true).setText('正在审查...');
                    Hui.util.Api.request({
                        url: 'admin/school/graduation-checks',
                        method: 'POST',
                        data: {
                            schoolId: schoolId,
                            trainingPlanId: planId,
                            commandId: newGuid(),
                            studentIds: selected.map(function (record) { return record.get('id'); })
                        }
                    }).then(function (rows) {
                        Ext.each(rows || [], function (row) {
                            if (counts[row.result] !== undefined) {
                                counts[row.result]++;
                            }
                        });
                        Ext.toast('已生成 ' + (rows || []).length + ' 条结果：符合 ' + counts.PASS +
                            ' 人、不符合 ' + counts.FAIL + ' 人、需人工复核 ' + counts.MANUAL_REVIEW + ' 人');
                        dialog.close();
                        ReloadCheckGrid();
                    }).catch(function (error) {
                        runButton.setDisabled(false).setText('发起审查');
                        Ext.toast((error && error.title) || '发起失败 (' + error.status + ')');
                    });
                }
            });

            dialog = Ext.create('Ext.window.Window', {
                title: '发起毕业审查',
                modal: true,
                width: 760,
                height: 520,
                layout: {type: 'vbox', align: 'stretch'},
                bodyPadding: '10 12 0',
                items: [planCombo, hintLabel, studentGrid],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'bottom',
                    cls: 'hui-action-toolbar',
                    items: ['->', {
                        text: '取消', ui: 'default-toolbar', handler: function () {
                            dialog.close();
                        }
                    }, runButton]
                }]
            });

            fetchBySchool(studentsBySchool, 'people/students', schoolId).then(function () {
                studentStore.loadData(studentsBySchool[schoolId] || []);
            });
            fetchPlanOptions(schoolId).then(function () {
                planCombo.getStore().loadData(publishedPlanOptions(schoolId), false);
            });
            dialog.show();
        }
        //#endregion

        function ReloadPlanGrid() {
            if (P_S_School.getValue()) {
                p_store.loadPage(p_store.currentPage || 1);
            }
        }

        function ReloadCheckGrid() {
            if (C_S_School.getValue()) {
                c_store.loadPage(c_store.currentPage || 1);
            }
        }

        function SearchPlans() {
            if (!P_S_School.getValue()) {
                Ext.toast('请先选择学校');
                return;
            }
            p_store.loadPage(1);
        }

        function ResetPlans() {
            P_S_School.reset();
            P_S_Major.reset();
            P_S_Grade.reset();
            P_S_Status.reset();
            P_S_Major.getStore().loadData(blankOptions('全部专业'));
            P_S_Grade.getStore().loadData(blankOptions('全部年级'));
            p_store.removeAll();
            pLoadError.setHidden(true);
        }

        function SearchChecks() {
            if (!C_S_School.getValue()) {
                Ext.toast('请先选择学校');
                return;
            }
            c_store.loadPage(1);
        }

        function ResetChecks() {
            C_S_School.reset();
            C_S_Plan.reset();
            C_S_Student.reset();
            C_S_Result.reset();
            C_S_Plan.getStore().loadData(blankOptions('全部方案'));
            C_S_Student.getStore().loadData(blankOptions('全部学生'));
            c_store.removeAll();
            cLoadError.setHidden(true);
        }

        p_listCard = Ext.create('Ext.panel.Panel', {
            layout: {type: 'vbox', align: 'stretch'},
            items: [Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [P_S_School, P_S_Major, P_S_Grade, P_S_Status,
                    Ext.create('Ext.button.Button', {
                        text: '查询', iconCls: 'x-fa fa-search', ui: 'default-toolbar', handler: SearchPlans
                    }),
                    Ext.create('Ext.button.Button', {
                        text: '重置', iconCls: 'x-fa fa-undo', ui: 'default-toolbar', handler: ResetPlans
                    })]
            }), pLoadError, {
                xtype: 'panel',
                cls: 'hui-grid-card',
                border: false,
                flex: 1,
                layout: 'fit',
                items: [p_grid],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'top',
                    ui: 'transparent',
                    cls: 'hui-action-toolbar',
                    items: [Ext.create('Ext.button.Button', {
                        text: '新增培养方案',
                        iconCls: 'x-fa fa-plus',
                        ui: 'default-toolbar',
                        handler: function () {
                            openPlanDetail(null);
                        }
                    }), {
                        xtype: 'label',
                        cls: 'hui-cell-sub',
                        text: '双击一行进单据；草稿能改课程与学分，发布后只能查看。'
                    }]
                }]
            }]
        });

        c_listCard = Ext.create('Ext.panel.Panel', {
            layout: {type: 'vbox', align: 'stretch'},
            items: [Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [C_S_School, C_S_Plan, C_S_Student, C_S_Result,
                    Ext.create('Ext.button.Button', {
                        text: '查询', iconCls: 'x-fa fa-search', ui: 'default-toolbar', handler: SearchChecks
                    }),
                    Ext.create('Ext.button.Button', {
                        text: '重置', iconCls: 'x-fa fa-undo', ui: 'default-toolbar', handler: ResetChecks
                    })]
            }), cLoadError, {
                xtype: 'panel',
                cls: 'hui-grid-card',
                border: false,
                flex: 1,
                layout: 'fit',
                items: [c_grid],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'top',
                    ui: 'transparent',
                    cls: 'hui-action-toolbar',
                    items: [Ext.create('Ext.button.Button', {
                        text: '发起毕业审查',
                        iconCls: 'x-fa fa-play',
                        ui: 'default-toolbar',
                        disabled: !can(CHECK_PERMISSION),
                        handler: function () {
                            openRunDialog();
                        }
                    }), {
                        xtype: 'label',
                        cls: 'hui-cell-sub',
                        text: '每次审查都会新增一批结果记录，历史保留，事后补录成绩不会改写已经出过的判定。'
                    }]
                }]
            }]
        });

        p_cardContainer = Ext.create('Ext.container.Container', {
            layout: 'card', flex: 1, items: [p_listCard]
        });
        c_cardContainer = Ext.create('Ext.container.Container', {
            layout: 'card', flex: 1, items: [c_listCard]
        });

        me.items = [{
            xtype: 'tabpanel',
            border: false,
            flex: 1,
            margin: 0,
            plain: true,
            minTabWidth: 40,
            resizeTabs: true,
            items: [{
                title: '培养方案',
                layout: {type: 'vbox', align: 'stretch'},
                items: [pCrumbBar, p_cardContainer]
            }, {
                title: '毕业审查',
                layout: {type: 'vbox', align: 'stretch'},
                items: [cCrumbBar, c_cardContainer]
            }]
        }];

        p_grid.on('rowdblclick', function (view, record) {
            openPlanDetail(record);
        });
        p_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10),
                act;

            if (!target) {
                return;
            }
            act = target.getAttribute('data-act');
            if (act === 'open' || act === 'edit') {
                openPlanDetail(record);
            } else if (act === 'publish') {
                loadPlanDetail(record.get('id'), record.get('schoolId')).then(function () {
                    p_cardContainer.setActiveItem(pDetailCard);
                    publishPlan();
                });
            }
        });

        c_grid.on('rowdblclick', function (view, record) {
            openCheckDetail(record);
        });
        c_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'open') {
                openCheckDetail(record);
            }
        });

        me.callParent(arguments);

        me.on('afterrender', loadSources, me, {single: true});
    }
});
