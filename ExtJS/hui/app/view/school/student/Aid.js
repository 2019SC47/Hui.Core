Ext.define('Hui.view.school.student.Aid', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-student-aid',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.util.Api',
        'Hui.component.PagingBar',
        'Ext.form.field.ComboBox',
        'Ext.form.field.Date',
        'Ext.form.field.Display',
        'Ext.form.field.Number',
        'Ext.form.field.Text',
        'Ext.form.field.TextArea',
        'Ext.form.field.Time',
        'Ext.grid.Panel',
        'Ext.tab.Panel',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 奖学金与资助：一张页两套对象，项目（DRAFT→OPEN→CLOSED）与申请（PENDING→APPROVED/REJECTED，CANCELLED 只来自学生端）。
    // 契约逐字段取自 SchoolAidAdminController + SchoolAidAdminService，没有的入口一律不做：
    //   两个查询 DTO 都没有 keyword，所以页面上没有关键字框；申请没有创建与删除端点，所以申请页签不出"新增"。
    //   发布与关闭、通过与驳回都是 commandId + expectedRevision 幂等，重放回原版本，页面按 replayed 分开提示。
    initComponent: function () {
        var me = this,
            schoolCandidates = [],
            termsBySchool = {},
            studentsBySchool = {},
            programOptionsBySchool = {},
            // note 跟着门控一起走：状态不在表里时门控退回 NEW，说明文字也一起退回，不会拼出 undefined
            programLifecycle = {
                NEW: {write: true, save: '保存草稿', publish: false, close: false, history: false,
                    note: '新建出来的是草稿，学生看不到也不能申请；发布即冻结规则并开放申请，之后名称、名额、金额都改不了，只能关闭。'},
                DRAFT: {write: true, save: '保存修改', publish: true, close: false, history: true,
                    note: '草稿还能继续改；一发布，名称、名额与金额就冻结了，后面只能关闭。'},
                OPEN: {write: false, save: null, publish: false, close: true, history: true,
                    note: '已发布的项目只能在待审申请全部审定完后关闭；预算与名额在通过每一笔申请时同步占用。'},
                CLOSED: {write: false, save: null, publish: false, close: false, history: true,
                    note: '关闭是终态，历史与已发放金额都保留，系统全程不删除项目。'}
            },
            programStatusMap = {
                DRAFT: {text: '草稿', cls: 'hui-tag-off'},
                OPEN: {text: '已发布', cls: 'hui-tag-ok'},
                CLOSED: {text: '已关闭', cls: 'hui-tag-off'}
            },
            applicationStatusMap = {
                PENDING: {text: '待审定', cls: 'hui-tag-warn'},
                APPROVED: {text: '已通过', cls: 'hui-tag-ok'},
                REJECTED: {text: '已驳回', cls: 'hui-tag-off'},
                CANCELLED: {text: '学生已撤回', cls: 'hui-tag-off'}
            },
            programCommands = {
                PUBLISH: {label: '发布', endpoint: 'publish', reasonRequired: false, confirm: '确认发布',
                    to: 'OPEN', permission: 'school.student.aid.publish',
                    tip: '发布即冻结本项目规则并开放学生申请；发布后不能再改名称、名额与金额，只能关闭。'},
                CLOSE: {label: '关闭', endpoint: 'close', reasonRequired: true, confirm: '确认关闭',
                    to: 'CLOSED', permission: 'school.student.aid.close',
                    tip: '关闭前必须先把待审申请全部审定完；关闭后学生不能再提交，已发放的金额不回退。'}
            },
            reviewCommands = {
                APPROVE: {label: '通过', to: 'APPROVED', reasonRequired: false,
                    tip: '通过按项目人均金额发放，同时占用一个名额与一份预算；名额或预算不足时整笔拒绝，不会部分发放。'},
                REJECT: {label: '驳回', to: 'REJECTED', reasonRequired: true,
                    tip: '驳回不占名额也不动预算，但必须写明原因，这条原因会永久留在审定历史里。'}
            };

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

        function moneyText(value) {
            var num = Number(value);

            return value === null || value === undefined || isNaN(num) ? '—' :
                Ext.util.Format.number(num, '0,000.00');
        }

        // 日期只截字符串，避免时区把 DateOnly 语义挪一天；时间戳才走 new Date
        function dateText(value) {
            return value ? Ext.String.htmlEncode(String(value).slice(0, 10)) : '—';
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function windowText(value, meta, record) {
            return dateText(record.get('startsAt')) + ' ~ ' + dateText(record.get('endsAt'));
        }

        function programStatusText(value) {
            var item = programStatusMap[value];

            return item ? '<span class="hui-tag ' + item.cls + '">' + Ext.String.htmlEncode(item.text) + '</span>' +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>' : textOrDash(value);
        }

        function applicationStatusText(value) {
            var item = applicationStatusMap[value];

            return item ? '<span class="hui-tag ' + item.cls + '">' + Ext.String.htmlEncode(item.text) + '</span>' +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>' : textOrDash(value);
        }

        // 留痕表里两种历史共用一套文案：项目只有 PUBLISH/CLOSE，申请是 APPROVE/REJECT/CANCEL
        function actionTypeText(value) {
            var known = {PUBLISH: '发布', CLOSE: '关闭', APPROVE: '通过', REJECT: '驳回', CANCEL: '学生撤回'};

            return Ext.String.htmlEncode(known[value] || '—') +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>';
        }

        function studentText(value, meta, record) {
            return Ext.String.htmlEncode(record.get('studentName') + '（' + record.get('studentNo') + '）');
        }

        function quotaText(value, meta, record) {
            return '已发 ' + record.get('awardedCount') + ' / 共 ' + record.get('quota') + ' 人';
        }

        function budgetText(value, meta, record) {
            return moneyText(record.get('awardedAmount')) + ' / ' + moneyText(record.get('totalBudget'));
        }

        function programHeadOf(row) {
            return row.code + ' · ' + row.name + '（' + row.termName + '）';
        }

        function applicationHeadOf(row) {
            return row.studentName + '（' + row.studentNo + '） · ' + row.programName;
        }

        function plainOf(record) {
            return record.getData();
        }

        function statusLabel(map, value) {
            var item = map[value];

            return item ? item.text : value;
        }

        // 日期与时间各一个控件，拼成本地当天该时刻再交出去（与考试页同一形态，Core 收 DateTimeOffset）
        function combineDateTime(dateValue, timeValue) {
            return new Date(dateValue.getFullYear(), dateValue.getMonth(), dateValue.getDate(),
                timeValue ? timeValue.getHours() : 0, timeValue ? timeValue.getMinutes() : 0);
        }

        //#region 候选池：学校 / 学期 / 学生 / 项目，全部按学校懒加载
        function fetchTerms(schoolId) {
            if (!schoolId) {
                return Promise.resolve([]);
            }
            if (termsBySchool[schoolId]) {
                return Promise.resolve(termsBySchool[schoolId]);
            }
            return Hui.util.Api.request({
                url: 'admin/school/academic/terms?schoolId=' + schoolId + '&pageSize=500&pageIndex=1'
            }).then(function (page) {
                termsBySchool[schoolId] = (page && page.items) || [];
                return termsBySchool[schoolId];
            }, function () {
                return [];
            });
        }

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
                studentsBySchool[schoolId] = (page && page.items) || [];
                return studentsBySchool[schoolId];
            }, function () {
                return [];
            });
        }

        function fetchProgramOptions(schoolId) {
            if (!schoolId) {
                return Promise.resolve([]);
            }
            if (programOptionsBySchool[schoolId]) {
                return Promise.resolve(programOptionsBySchool[schoolId]);
            }
            return Hui.util.Api.request({
                url: 'admin/school/aid/programs/options?schoolId=' + schoolId + '&pageSize=500&pageIndex=1'
            }).then(function (page) {
                programOptionsBySchool[schoolId] = (page && page.items) || [];
                return programOptionsBySchool[schoolId];
            }, function () {
                return [];
            });
        }

        // 单据里的学校候选不带"请选择学校"占位：学校必选，选了占位等于没选
        function schoolOptions() {
            var list = [];

            Ext.each(schoolCandidates, function (item) {
                if (item.value) {
                    list.push(item);
                }
            });
            return list;
        }

        function termOptions(schoolId, withBlank) {
            var list = withBlank ? [{value: '', text: '全部学期'}] : [];

            Ext.each(termsBySchool[schoolId] || [], function (item) {
                list.push({value: item.id, text: item.name + (item.enabled ? '' : '（已停用）')});
            });
            return list;
        }

        function studentOptions(schoolId) {
            var list = [{value: '', text: '全部学生'}];

            Ext.each(studentsBySchool[schoolId] || [], function (item) {
                list.push({value: item.id, text: item.name + '（' + item.studentNo + '）'});
            });
            return list;
        }

        function programOptions(schoolId) {
            var list = [{value: '', text: '全部项目'}];

            Ext.each(programOptionsBySchool[schoolId] || [], function (item) {
                list.push({value: item.id, text: item.code + '　' + item.name});
            });
            return list;
        }

        function loadSources() {
            return Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'})
                .then(function (page) {
                    schoolCandidates = [{value: '', text: '请选择学校'}];
                    Ext.each((page && page.items) || [], function (item) {
                        schoolCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                    });
                    P_S_School.getStore().loadData(schoolCandidates);
                    A_S_School.getStore().loadData(schoolCandidates);
                }, function () {
                    // 候选拉不到只影响下拉，筛选条件与已加载数据照常
                });
        }
        //#endregion

        //#region 项目查询条
        var P_S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '请选择学校'}]},
                value: ''
            }),
            P_S_Term = Ext.create('Ext.form.field.ComboBox', {
                width: 200,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                emptyText: '全部学期',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学期'}]},
                value: ''
            }),
            P_S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'DRAFT', text: '草稿 DRAFT'},
                        {value: 'OPEN', text: '已发布 OPEN'}, {value: 'CLOSED', text: '已关闭 CLOSED'}]
                },
                value: ''
            });

        P_S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            P_S_Term.setValue('');
            P_S_Term.getStore().loadData([{value: '', text: '全部学期'}]);
            fetchTerms(schoolId).then(function () {
                P_S_Term.getStore().loadData(termOptions(schoolId, true));
            });
        });

        function GetProgramSearch() {
            return {
                schoolId: P_S_School.getValue() || '',
                termId: P_S_Term.getValue() || '',
                status: P_S_Status.getValue() || ''
            };
        }
        //#endregion

        //#region 项目主表
        var pLoadError = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            margin: '0 0 12',
            listeners: {
                element: 'el',
                click: function (event, target) {
                    if (target && target.getAttribute('data-action') === 'retry') {
                        event.preventDefault();
                        ReloadProgramGrid();
                    }
                }
            }
        });

        var p_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'schoolId', 'termId', 'termName', 'code', 'name', 'description', 'quota',
                'awardedCount', 'totalBudget', 'awardedAmount', 'amountPerPerson', 'startsAt', 'endsAt',
                'status', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/aid/programs'),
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
                    Ext.apply(store.proxy.extraParams, GetProgramSearch());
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

        function programActionText(value, meta, record) {
            var gate = programLifecycle[record.get('status')] || programLifecycle.NEW,
                sep = '<span class="hui-col-sep">|</span>',
                links = ['<a class="hui-link" data-act="open">打开</a>'];

            if (gate.write) {
                links.push('<a class="hui-link" data-act="edit">编辑</a>');
                links.push('<a class="hui-link" data-act="publish">发布</a>');
            } else if (gate.close) {
                links.push('<a class="hui-link" data-act="close">关闭</a>');
            }
            return links.join(sep);
        }

        var p_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'aid_program_grid'}],
            store: p_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '请先选择学校后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '学期', dataIndex: 'termName', width: 170, renderer: textOrDash
            }, {
                text: '编号', dataIndex: 'code', width: 110, renderer: textOrDash
            }, {
                text: '项目名称', dataIndex: 'name', width: 190, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {
                text: '资助说明', dataIndex: 'description', flex: 1, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {
                text: '名额', dataIndex: 'quota', width: 130, align: 'center', renderer: quotaText
            }, {
                text: '人均金额', dataIndex: 'amountPerPerson', width: 110, align: 'right', renderer: moneyText
            }, {
                text: '已发放 / 预算', dataIndex: 'totalBudget', width: 170, align: 'right', renderer: budgetText
            }, {
                text: '申请窗口', dataIndex: 'startsAt', width: 180, renderer: windowText
            }, {
                text: '状态', dataIndex: 'status', width: 150, renderer: programStatusText
            }, {
                text: '操作', width: 150, menuDisabled: true, renderer: programActionText
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 项目留痕（出参是裸数组，没有分页壳，所以这里不挂分页条）
        var ph_store = Ext.create('Ext.data.JsonStore', {
                fields: ['actionType', 'commandId', 'expectedRevision', 'revision', 'status',
                    'awardedAmount', 'reason', 'operatorId', 'operatorName', 'createdAt'],
                proxy: {
                    type: 'ajax',
                    url: '',
                    // actions 端点只认 id 与 schoolId，不给它挂上 store 默认的分页参数
                    pageParam: null,
                    startParam: null,
                    limitParam: null,
                    sortParam: null,
                    groupParam: null,
                    noCache: true,
                    reader: {type: 'json', rootProperty: 'data'}
                },
                listeners: {
                    beforeload: function (store) {
                        if (!p_current) {
                            return false;
                        }
                        store.proxy.url = Hui.util.Api.absUrl('admin/school/aid/programs/' + p_current.id + '/actions');
                        Ext.apply(store.proxy.extraParams, {schoolId: p_current.schoolId});
                    }
                }
            }),
            ph_grid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                sortableColumns: false,
                plugins: [{ptype: 'pLayout', layoutKey: 'aid_program_history'}],
                store: ph_store,
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '该项目还没有发布或关闭记录',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '动作', dataIndex: 'actionType', width: 110, renderer: actionTypeText
                }, {
                    text: '版本', dataIndex: 'expectedRevision', width: 100, align: 'center',
                    renderer: function (value, meta, row) {
                        return 'R' + value + ' → R' + row.get('revision');
                    }
                }, {
                    text: '操作后状态', dataIndex: 'status', width: 150, renderer: programStatusText
                }, {
                    text: '操作人', dataIndex: 'operatorName', width: 110, renderer: textOrDash
                }, {
                    text: '原因', dataIndex: 'reason', flex: 1, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
                }, {
                    text: '操作时间', dataIndex: 'createdAt', width: 130, renderer: timeText
                }]
            });

        ph_store.on('load', function (store, rows, successful, operation) {
            if (!successful) {
                Ext.toast(Hui.util.Api.buildError(operation).title || '历史读取失败');
            }
        });
        //#endregion

        //#region 项目单据
        var pf_school = Ext.create('Ext.form.field.ComboBox', {
                fieldLabel: '学校', columnWidth: 0.25, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择学校',
                msgTarget: 'under', store: {fields: ['value', 'text'], data: []}
            }),
            pf_term = Ext.create('Ext.form.field.ComboBox', {
                fieldLabel: '学期', columnWidth: 0.25, editable: false, queryMode: 'local',
                displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择学期',
                msgTarget: 'under', emptyText: '先选学校', store: {fields: ['value', 'text'], data: []}
            }),
            pf_status = Ext.create('Ext.form.field.Display', {fieldLabel: '状态', columnWidth: 0.25, value: '—'}),
            pf_revision = Ext.create('Ext.form.field.Display', {fieldLabel: '已修改次数', columnWidth: 0.25, value: '—'}),
            pf_code = Ext.create('Ext.form.field.Text', {
                fieldLabel: '项目编号', columnWidth: 0.25, maxLength: 50, grow: true, growMax: 220,
                allowBlank: false, blankText: '项目编号必填', msgTarget: 'under',
                emptyText: '同一学期内不可重复，重复会整单被拒'
            }),
            pf_name = Ext.create('Ext.form.field.Text', {
                fieldLabel: '项目名称', columnWidth: 0.5, maxLength: 150, grow: true, growMax: 420,
                allowBlank: false, blankText: '项目名称必填', msgTarget: 'under',
                emptyText: '如"国家助学金（一等）"'
            }),
            pf_awarded = Ext.create('Ext.form.field.Display', {fieldLabel: '已发放名额', columnWidth: 0.25, value: '—'}),
            pf_quota = Ext.create('Ext.form.field.Number', {
                fieldLabel: '资助名额', columnWidth: 0.25, minValue: 1, allowDecimals: false,
                allowBlank: false, blankText: '名额至少 1 人', msgTarget: 'under',
                invalidText: '名额必须是 1 或更大的整数'
            }),
            pf_amount = Ext.create('Ext.form.field.Number', {
                fieldLabel: '人均金额', columnWidth: 0.25, minValue: 0.01, decimalPrecision: 2,
                allowBlank: false, blankText: '人均金额必填', msgTarget: 'under',
                invalidText: '金额必须大于 0，最多两位小数'
            }),
            pf_budget = Ext.create('Ext.form.field.Number', {
                fieldLabel: '预算总额', columnWidth: 0.25, minValue: 0.01, decimalPrecision: 2,
                allowBlank: false, blankText: '预算总额必填', msgTarget: 'under',
                invalidText: '预算必须大于 0 且不低于人均金额'
            }),
            pf_awardedAmount = Ext.create('Ext.form.field.Display', {
                fieldLabel: '已用预算', columnWidth: 0.25, value: '—'
            }),
            pf_startDate = Ext.create('Ext.form.field.Date', {
                fieldLabel: '开始日期', columnWidth: 0.25, format: 'Y-m-d',
                allowBlank: false, blankText: '开始日期必填', msgTarget: 'under'
            }),
            pf_startTime = Ext.create('Ext.form.field.Time', {
                fieldLabel: '开始时间', columnWidth: 0.15, format: 'H:i', allowBlank: true,
                increment: 5, msgTarget: 'under'
            }),
            pf_endDate = Ext.create('Ext.form.field.Date', {
                fieldLabel: '截止日期', columnWidth: 0.25, format: 'Y-m-d',
                allowBlank: false, blankText: '截止日期必填', msgTarget: 'under'
            }),
            pf_endTime = Ext.create('Ext.form.field.Time', {
                fieldLabel: '截止时间', columnWidth: 0.15, format: 'H:i', allowBlank: true,
                increment: 5, msgTarget: 'under'
            }),
            pf_description = Ext.create('Ext.form.field.TextArea', {
                fieldLabel: '资助说明', columnWidth: 1, maxLength: 2000, height: 74,
                allowBlank: false, blankText: '资助说明必填', msgTarget: 'under',
                emptyText: '写给申请学生看的认定条件与发放方式，发布后学生端按这里的内容申报'
            }),
            pf_note = Ext.create('Ext.form.field.Display', {hideLabel: true, columnWidth: 1}),
            pf_editableFields = [pf_term, pf_code, pf_name, pf_quota, pf_amount, pf_budget,
                pf_startDate, pf_startTime, pf_endDate, pf_endTime, pf_description],
            pf_form = Ext.create('Ext.form.Panel', {
                cls: 'view-readonly-form',
                border: false,
                bodyPadding: '15 60 15 60',
                height: 372,
                scrollable: 'y',
                defaults: {labelWidth: 100, labelAlign: 'right', minHeight: 24, margin: '0 40 0 0'},
                items: [{
                    xtype: 'fieldcontainer',
                    layout: 'column',
                    anchor: '100%',
                    margin: '15 0',
                    padding: '10 0',
                    defaults: {labelWidth: 100, labelAlign: 'right', minHeight: 24, margin: '0 40 0 0'},
                    items: [pf_school, pf_term, pf_status, pf_revision,
                        pf_code, pf_name, pf_quota, pf_awarded,
                        pf_amount, pf_budget, pf_awardedAmount, pf_description,
                        pf_startDate, pf_startTime, pf_endDate, pf_endTime, pf_note]
                }]
            }),
            pSave = Ext.create('Ext.button.Button', {
                text: '保存草稿', iconCls: 'x-fa fa-save', ui: 'default-toolbar', handler: saveProgram
            }),
            pPublish = Ext.create('Ext.button.Button', {
                text: '发布', iconCls: 'x-fa fa-upload', ui: 'default-toolbar',
                handler: function () {
                    openProgramCommand(p_current, 'PUBLISH');
                }
            }),
            pClose = Ext.create('Ext.button.Button', {
                text: '关闭', iconCls: 'x-fa fa-lock', ui: 'default-toolbar',
                handler: function () {
                    openProgramCommand(p_current, 'CLOSE');
                }
            }),
            pRefresh = Ext.create('Ext.button.Button', {
                text: '重新读取', iconCls: 'x-fa fa-refresh', ui: 'default-toolbar',
                handler: function () {
                    if (p_current) {
                        loadProgramDetail(p_current.id, p_current.schoolId);
                    }
                }
            }),
            pBack = Ext.create('Ext.button.Button', {
                text: '返回列表', iconCls: 'x-fa fa-list', ui: 'default-toolbar', handler: backToProgramList
            }),
            pCrumbCurrent = Ext.create('Ext.Component', {cls: 'hui-crumb-current', html: '资助项目详情'}),
            pCrumbList = Ext.create('Ext.Component', {
                cls: 'hui-crumb-item', html: '资助项目',
                listeners: {element: 'el', click: backToProgramList}
            }),
            pCrumbBar = Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-page-crumb', height: 32, padding: '0 6', hidden: true,
                items: [pCrumbList, {xtype: 'component', cls: 'hui-crumb-sep', html: '/'}, pCrumbCurrent, '->']
            });

        // 单据里只有新建状态能改学校，改完必须重铺学期候选，否则会带着上一所学校的学期去提交
        pf_school.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            pf_term.setValue('');
            pf_term.getStore().loadData([]);
            fetchTerms(schoolId).then(function () {
                pf_term.getStore().loadData(termOptions(schoolId, false));
            });
        });

        function applyProgramState(state) {
            var gate = programLifecycle[state] || programLifecycle.NEW;

            pf_school.setReadOnly(state !== 'NEW');
            Ext.each(pf_editableFields, function (field) {
                field.setReadOnly(!gate.write);
            });
            pSave.setHidden(!gate.save);
            pSave.setText(gate.save || '保存草稿');
            pPublish.setHidden(!gate.publish);
            pPublish.setDisabled(gate.publish && !can(programCommands.PUBLISH.permission));
            pClose.setHidden(!gate.close);
            pClose.setDisabled(gate.close && !can(programCommands.CLOSE.permission));
            pRefresh.setHidden(state === 'NEW');
            pHistSection.setHidden(!gate.history);
            pf_note.setValue(state === 'NEW' ? gate.note
                : '当前状态' + statusLabel(programStatusMap, state) + '（' + state + '）。' + gate.note);
        }

        function fillProgramDetail(dto) {
            p_current = dto;
            pf_school.getStore().loadData(schoolOptions());
            pf_school.setValue(dto.schoolId);
            fetchTerms(dto.schoolId).then(function () {
                pf_term.getStore().loadData(termOptions(dto.schoolId, false));
                pf_term.setValue(dto.termId);
            });
            pf_code.setValue(dto.code);
            pf_name.setValue(dto.name);
            pf_description.setValue(dto.description);
            pf_quota.setValue(dto.quota);
            pf_amount.setValue(dto.amountPerPerson);
            pf_budget.setValue(dto.totalBudget);
            pf_awarded.setValue(dto.awardedCount + ' / ' + dto.quota + ' 人');
            pf_awardedAmount.setValue(moneyText(dto.awardedAmount) + ' / ' + moneyText(dto.totalBudget));
            pf_status.setRawValue(programStatusText(dto.status));
            pf_revision.setValue('R' + dto.revision);
            pf_startDate.setValue(new Date(dto.startsAt));
            pf_startTime.setValue(new Date(dto.startsAt));
            pf_endDate.setValue(new Date(dto.endsAt));
            pf_endTime.setValue(new Date(dto.endsAt));
            applyProgramState(dto.status);
            pCrumbCurrent.setHtml(Ext.String.htmlEncode(programHeadOf(dto)));
            ph_store.load();
        }

        function fillProgramBlank() {
            var schoolId = P_S_School.getValue();

            p_current = null;
            pf_form.getForm().reset();
            pf_school.getStore().loadData(schoolOptions());
            pf_term.getStore().loadData([]);
            if (schoolId) {
                pf_school.setValue(schoolId);
                fetchTerms(schoolId).then(function () {
                    pf_term.getStore().loadData(termOptions(schoolId, false));
                });
            }
            pf_status.setValue('草稿（未发布）');
            pf_revision.setValue('—');
            pf_awarded.setValue('0 / —');
            pf_awardedAmount.setValue('—');
            pf_quota.setValue(1);
            pf_startDate.setValue(new Date());
            pf_endDate.setValue(Ext.Date.add(new Date(), Ext.Date.DAY, 30));
            applyProgramState('NEW');
            pCrumbCurrent.setHtml('新增资助项目');
            ph_store.removeAll();
        }

        function loadProgramDetail(id, schoolId) {
            return Hui.util.Api.request({
                url: 'admin/school/aid/programs/' + id + '?schoolId=' + schoolId
            }).then(function (dto) {
                fillProgramDetail(dto);
            }, function (error) {
                Ext.toast((error && error.title) || '详情读取失败 (' + error.status + ')');
                backToProgramList();
            });
        }

        function saveProgram(button) {
            var basic = pf_form.getForm(),
                isNew = !p_current,
                record = p_current,
                startsAt, endsAt, payload;

            if (!basic.isValid()) {
                return;
            }
            startsAt = combineDateTime(pf_startDate.getValue(), pf_startTime.getValue());
            endsAt = combineDateTime(pf_endDate.getValue(), pf_endTime.getValue());
            if (endsAt.getTime() <= startsAt.getTime()) {
                Ext.toast('截止日期必须晚于开始日期。');
                return;
            }
            if (Number(pf_budget.getValue()) < Number(pf_amount.getValue())) {
                Ext.toast('预算总额不能低于人均金额。');
                return;
            }
            payload = {
                schoolId: pf_school.getValue(),
                termId: pf_term.getValue(),
                code: pf_code.getValue(),
                name: pf_name.getValue(),
                description: pf_description.getValue(),
                quota: Number(pf_quota.getValue()),
                amountPerPerson: Number(pf_amount.getValue()),
                totalBudget: Number(pf_budget.getValue()),
                startsAt: startsAt,
                endsAt: endsAt
            };
            if (!isNew) {
                payload.expectedRevision = record.revision;
            }
            button.setDisabled(true).setText('保存中...');

            // 新增走 POST（不允许带 Id），编辑走 PUT /programs/{id}，条件更新只认草稿与版本号
            Hui.util.Api.request({
                url: 'admin/school/aid/programs' + (isNew ? '' : '/' + record.id),
                method: isNew ? 'POST' : 'PUT',
                data: payload
            }).then(function (savedId) {
                Ext.toast(isNew ? '草稿已保存，发布后学生才能申请' : '已保存');
                button.setDisabled(false).setText(isNew ? '保存草稿' : '保存修改');
                clearProgramOptionCache();
                ReloadProgramGrid();
                loadProgramDetail(isNew ? savedId : record.id, payload.schoolId);
            }).catch(function (error) {
                button.setDisabled(false).setText(isNew ? '保存草稿' : '保存修改');
                Ext.toast((error && error.title) || '保存失败 (' + error.status + ')');
            });
        }

        function clearProgramOptionCache() {
            programOptionsBySchool = {};
        }

        // 写完之后的收口：列表当前页与单据卡都回读服务端，但不把人踢回列表
        function afterProgramMutation(id) {
            clearProgramOptionCache();
            ReloadProgramGrid();
            if (p_current && p_current.id === id) {
                loadProgramDetail(id, p_current.schoolId);
            }
        }

        function openProgramCommand(target, actionType) {
            var command = programCommands[actionType],
                form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {anchor: '100%', labelWidth: 90, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield', fieldLabel: '项目',
                        value: Ext.String.htmlEncode(programHeadOf(target))
                    }, {
                        xtype: 'displayfield', fieldLabel: '状态迁移',
                        value: Ext.String.htmlEncode(statusLabel(programStatusMap, target.status) + '（' +
                            target.status + '） → ' + statusLabel(programStatusMap, command.to) + '（' + command.to + '）')
                    }, {
                        xtype: 'displayfield', fieldLabel: '当前版本',
                        value: 'R' + target.revision + ' 版；若在你打开之后别人已改动，本次提交会被拒绝，需要重新打开这张单。'
                    }, {
                        name: 'reason', xtype: 'textarea', fieldLabel: command.reasonRequired ? '关闭原因' : '发布说明',
                        maxLength: 1000, height: 70, allowBlank: !command.reasonRequired,
                        blankText: command.label + '必须写明原因。', msgTarget: 'under',
                        emptyText: command.reasonRequired
                            ? '写明为什么关闭，这条会永久留在处置历史里。'
                            : '可空，填了会一并记入处置历史。'
                    }, {
                        xtype: 'displayfield', hideLabel: true, value: Ext.String.htmlEncode(command.tip)
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: command.label + '资助项目',
                width: 520,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消', handler: function () { win.close(); }
                }, {
                    text: command.confirm,
                    handler: function (button) {
                        var basic = form.getForm(), values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('提交中...');

                        Hui.util.Api.request({
                            url: 'admin/school/aid/programs/' + target.id + '/' + command.endpoint,
                            method: 'POST',
                            data: {
                                schoolId: target.schoolId,
                                commandId: newGuid(),
                                expectedRevision: target.revision,
                                reason: values.reason ? values.reason.trim() : null
                            }
                        }).then(function (result) {
                            Ext.toast(result && result.replayed
                                ? '这条操作之前已经提交过，当前状态：' + statusLabel(programStatusMap, result.status)
                                : '已' + command.label + '，当前版本 R' + (result ? result.revision : target.revision + 1));
                            win.close();
                            afterProgramMutation(target.id);
                        }).catch(function (error) {
                            button.setDisabled(false).setText(command.confirm);
                            Ext.toast((error && error.title) || '提交失败 (' + error.status + ')');
                        });
                    }
                }]
            });
            win.show();
        }
        //#endregion

        //#region 项目卡容器
        var pHistSection = null,
            pDetailCard = null,
            p_current = null,
            p_listCard, p_cardContainer;

        function ensureProgramCard() {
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
                    height: 412,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">资助项目</div>',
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
                }, pHistSection = Ext.create('Ext.panel.Panel', {
                    ui: 'light',
                    collapsible: true,
                    height: 300,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">处置历史</div>',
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
                    layout: 'fit',
                    items: [ph_grid]
                })],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'bottom',
                    cls: 'hui-action-toolbar',
                    items: ['->', pBack, pRefresh, '-', pSave, pPublish, pClose]
                }]
            });
            p_cardContainer.add(pDetailCard);
            return pDetailCard;
        }

        function openProgramDetail(record) {
            ensureProgramCard();
            pCrumbBar.setHidden(false);
            p_cardContainer.setActiveItem(pDetailCard);
            if (record) {
                loadProgramDetail(record.get('id'), record.get('schoolId'));
            } else {
                fillProgramBlank();
            }
        }

        function backToProgramList() {
            pCrumbBar.setHidden(true);
            p_cardContainer.setActiveItem(p_listCard);
        }

        function ReloadProgramGrid() {
            // 学校是列表的硬条件：没在查询条里选过就不回读，免得把"请选择学校。"的失败条甩在刚保存成功的用户脸上
            if (P_S_School.getValue()) {
                p_store.loadPage(p_store.currentPage || 1);
            }
        }

        function SearchPrograms() {
            if (!P_S_School.getValue()) {
                Ext.toast('请先选择学校');
                return;
            }
            p_store.loadPage(1);
        }

        function ResetPrograms() {
            P_S_School.reset();
            P_S_Status.reset();
            P_S_Term.setValue('');
            P_S_Term.getStore().loadData([{value: '', text: '全部学期'}]);
            // 学校是硬条件，清空后退回空态，不发起查询
            p_store.removeAll();
            pLoadError.setHidden(true);
        }

        p_listCard = Ext.create('Ext.panel.Panel', {
            layout: {type: 'vbox', align: 'stretch'},
            items: [Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [P_S_School, P_S_Term, P_S_Status,
                    Ext.create('Ext.button.Button', {
                        text: '查询', iconCls: 'x-fa fa-search', ui: 'default-toolbar', handler: SearchPrograms
                    }),
                    Ext.create('Ext.button.Button', {
                        text: '重置', iconCls: 'x-fa fa-undo', ui: 'default-toolbar', handler: ResetPrograms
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
                        text: '新增资助项目',
                        iconCls: 'x-fa fa-plus',
                        ui: 'default-toolbar',
                        handler: function () {
                            openProgramDetail(null);
                        }
                    }), {
                        xtype: 'tbspacer',
                        width: 8
                    }, {
                        xtype: 'label',
                        cls: 'hui-cell-sub',
                        text: '双击一行进单据；草稿可编辑并发布，发布后只能关闭。关闭前必须先把待审申请全部审定完，全程没有删除。'
                    }]
                }]
            }]
        });
        //#endregion

        //#region 申请查询条
        var A_S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '请选择学校'}]},
                value: ''
            }),
            A_S_Program = Ext.create('Ext.form.field.ComboBox', {
                width: 230,
                editable: true,
                forceSelection: true,
                anyMatch: true,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                emptyText: '全部项目',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部项目'}]},
                value: ''
            }),
            A_S_Student = Ext.create('Ext.form.field.ComboBox', {
                width: 180,
                editable: true,
                forceSelection: true,
                anyMatch: true,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                emptyText: '全部学生',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学生'}]},
                value: ''
            }),
            A_S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 160,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'PENDING', text: '待审定 PENDING'},
                        {value: 'APPROVED', text: '已通过 APPROVED'}, {value: 'REJECTED', text: '已驳回 REJECTED'},
                        {value: 'CANCELLED', text: '学生已撤回 CANCELLED'}]
                },
                value: ''
            });

        A_S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            A_S_Program.setValue('');
            A_S_Student.setValue('');
            A_S_Program.getStore().loadData([{value: '', text: '全部项目'}]);
            A_S_Student.getStore().loadData([{value: '', text: '全部学生'}]);
            Promise.all([fetchProgramOptions(schoolId), fetchStudents(schoolId)]).then(function () {
                A_S_Program.getStore().loadData(programOptions(schoolId));
                A_S_Student.getStore().loadData(studentOptions(schoolId));
            });
        });

        function GetApplicationSearch() {
            return {
                schoolId: A_S_School.getValue() || '',
                programId: A_S_Program.getValue() || '',
                studentId: A_S_Student.getValue() || '',
                status: A_S_Status.getValue() || ''
            };
        }
        //#endregion

        //#region 申请主表
        var aLoadError = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            margin: '0 0 12',
            listeners: {
                element: 'el',
                click: function (event, target) {
                    if (target && target.getAttribute('data-action') === 'retry') {
                        event.preventDefault();
                        ReloadApplicationGrid();
                    }
                }
            }
        });

        var a_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'programId', 'schoolId', 'studentId', 'studentNo', 'studentName', 'programName',
                'reason', 'status', 'revision', 'awardedAmount', 'createdAt', 'reviewedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/aid/applications'),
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
                    Ext.apply(store.proxy.extraParams, GetApplicationSearch());
                },
                load: function (store, records, successful, operation) {
                    var error;

                    if (successful) {
                        aLoadError.setHidden(true);
                        return;
                    }
                    error = Hui.util.Api.buildError(operation);
                    aLoadError.setHtml('<i class="x-fa fa-triangle-exclamation"></i>' +
                        Ext.String.htmlEncode(error.title || '请求失败 (' + error.status + ')') +
                        (error.traceId ? ' · traceId ' + Ext.String.htmlEncode(error.traceId) : '') +
                        '<a class="hui-link" href="#" data-action="retry">重试</a>');
                    aLoadError.setHidden(false);
                }
            }
        });

        function applicationActionText(value, meta, record) {
            var reviewable = record.get('status') === 'PENDING',
                sep = '<span class="hui-col-sep">|</span>',
                links = ['<a class="hui-link" data-act="open">打开</a>'];

            if (reviewable) {
                links.push('<a class="hui-link" data-act="approve">通过</a>');
                links.push('<a class="hui-link" data-act="reject">驳回</a>');
            }
            return links.join(sep);
        }

        var a_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'aid_application_grid'}],
            store: a_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '请先选择学校后点"查询"加载申请',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '学生', dataIndex: 'studentId', width: 150, renderer: studentText
            }, {
                text: '资助项目', dataIndex: 'programName', width: 190, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {
                text: '申请事由', dataIndex: 'reason', flex: 1, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {
                text: '状态', dataIndex: 'status', width: 160, renderer: applicationStatusText
            }, {
                text: '发放金额', dataIndex: 'awardedAmount', width: 110, align: 'right', renderer: moneyText
            }, {
                text: '申请时间', dataIndex: 'createdAt', width: 130, renderer: timeText
            }, {
                text: '审定时间', dataIndex: 'reviewedAt', width: 130, renderer: timeText
            }, {
                text: '操作', width: 170, menuDisabled: true, renderer: applicationActionText
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 申请留痕
        var ah_store = Ext.create('Ext.data.JsonStore', {
                fields: ['actionType', 'commandId', 'expectedRevision', 'revision', 'status',
                    'awardedAmount', 'reason', 'operatorId', 'operatorName', 'createdAt'],
                proxy: {
                    type: 'ajax',
                    url: '',
                    pageParam: null,
                    startParam: null,
                    limitParam: null,
                    sortParam: null,
                    groupParam: null,
                    noCache: true,
                    reader: {type: 'json', rootProperty: 'data'}
                },
                listeners: {
                    beforeload: function (store) {
                        if (!a_current) {
                            return false;
                        }
                        store.proxy.url = Hui.util.Api.absUrl(
                            'admin/school/aid/applications/' + a_current.id + '/actions');
                        Ext.apply(store.proxy.extraParams, {schoolId: a_current.schoolId});
                    },
                    load: function (store, rows, successful, operation) {
                        if (!successful) {
                            Ext.toast(Hui.util.Api.buildError(operation).title || '历史读取失败');
                        }
                    }
                }
            }),
            ah_grid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                sortableColumns: false,
                plugins: [{ptype: 'pLayout', layoutKey: 'aid_application_history'}],
                store: ah_store,
                viewConfig: {
                    deferEmptyText: false,
                    emptyText: '该申请还没有审定记录',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '动作', dataIndex: 'actionType', width: 120, renderer: actionTypeText
                }, {
                    text: '版本', dataIndex: 'expectedRevision', width: 100, align: 'center',
                    renderer: function (value, meta, row) {
                        return 'R' + value + ' → R' + row.get('revision');
                    }
                }, {
                    text: '审定后状态', dataIndex: 'status', width: 160, renderer: applicationStatusText
                }, {
                    // 申请留痕才带发放金额：项目留痕这一列在 Core 里不赋值，恒 0
                    text: '发放金额', dataIndex: 'awardedAmount', width: 110, align: 'right', renderer: moneyText
                }, {
                    text: '审定人', dataIndex: 'operatorName', width: 110, renderer: textOrDash
                }, {
                    text: '原因', dataIndex: 'reason', flex: 1, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
                }, {
                    text: '审定时间', dataIndex: 'createdAt', width: 130, renderer: timeText
                }]
            });
        //#endregion

        //#region 申请单据（只读表头 + 审定动作，Core 没有申请的新增与编辑端点）
        var af_student = Ext.create('Ext.form.field.Display', {fieldLabel: '学生', columnWidth: 0.25, value: '—'}),
            af_program = Ext.create('Ext.form.field.Display', {fieldLabel: '资助项目', columnWidth: 0.5, value: '—'}),
            af_status = Ext.create('Ext.form.field.Display', {fieldLabel: '状态', columnWidth: 0.25, value: '—'}),
            af_revision = Ext.create('Ext.form.field.Display', {fieldLabel: '已修改次数', columnWidth: 0.25, value: '—'}),
            af_amount = Ext.create('Ext.form.field.Display', {fieldLabel: '发放金额', columnWidth: 0.25, value: '—'}),
            af_created = Ext.create('Ext.form.field.Display', {fieldLabel: '申请时间', columnWidth: 0.25, value: '—'}),
            af_reviewed = Ext.create('Ext.form.field.Display', {fieldLabel: '审定时间', columnWidth: 0.25, value: '—'}),
            af_reason = Ext.create('Ext.form.field.TextArea', {
                fieldLabel: '申请事由', columnWidth: 1, readOnly: true, height: 74,
                msgTarget: 'under'
            }),
            af_note = Ext.create('Ext.form.field.Display', {hideLabel: true, columnWidth: 1}),
            af_form = Ext.create('Ext.form.Panel', {
                cls: 'view-readonly-form',
                border: false,
                bodyPadding: '15 60 15 60',
                height: 300,
                scrollable: 'y',
                defaults: {labelWidth: 100, labelAlign: 'right', minHeight: 24, margin: '0 40 0 0'},
                items: [{
                    xtype: 'fieldcontainer',
                    layout: 'column',
                    anchor: '100%',
                    margin: '15 0',
                    padding: '10 0',
                    defaults: {labelWidth: 100, labelAlign: 'right', minHeight: 24, margin: '0 40 0 0'},
                    items: [af_student, af_program, af_status, af_revision,
                        af_amount, af_created, af_reviewed, af_reason, af_note]
                }]
            }),
            aApprove = Ext.create('Ext.button.Button', {
                text: '通过', iconCls: 'x-fa fa-check', ui: 'default-toolbar',
                handler: function () {
                    openReviewDialog(a_current, 'APPROVE');
                }
            }),
            aReject = Ext.create('Ext.button.Button', {
                text: '驳回', iconCls: 'x-fa fa-times', ui: 'default-toolbar',
                handler: function () {
                    openReviewDialog(a_current, 'REJECT');
                }
            }),
            aRefresh = Ext.create('Ext.button.Button', {
                text: '重新读取', iconCls: 'x-fa fa-refresh', ui: 'default-toolbar',
                handler: function () {
                    if (a_current) {
                        loadApplicationDetail(a_current.id, a_current.schoolId);
                    }
                }
            }),
            aBack = Ext.create('Ext.button.Button', {
                text: '返回列表', iconCls: 'x-fa fa-list', ui: 'default-toolbar', handler: backToApplicationList
            }),
            aCrumbCurrent = Ext.create('Ext.Component', {cls: 'hui-crumb-current', html: '资助申请详情'}),
            aCrumbList = Ext.create('Ext.Component', {
                cls: 'hui-crumb-item', html: '资助申请',
                listeners: {element: 'el', click: backToApplicationList}
            }),
            aCrumbBar = Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-page-crumb', height: 32, padding: '0 6', hidden: true,
                items: [aCrumbList, {xtype: 'component', cls: 'hui-crumb-sep', html: '/'}, aCrumbCurrent, '->']
            });

        function applyApplicationState(state) {
            var reviewable = state === 'PENDING';

            aApprove.setHidden(!reviewable);
            aApprove.setDisabled(reviewable && !can('school.student.aid.review'));
            aReject.setHidden(!reviewable);
            aReject.setDisabled(reviewable && !can('school.student.aid.review'));
            af_note.setValue(reviewable
                ? '待审定的申请可以通过或驳回。通过按项目人均金额发放并占用一个名额与一份预算；项目名称下方显示的项目状态由服务端判定，项目一旦关闭就不能再审。'
                : '当前状态' + statusLabel(applicationStatusMap, state) + '（' + state + '）是终态，' +
                    '管理端不能再改；学生自行撤回的申请（CANCELLED）同样只读，系统没有删除申请的端点。');
        }

        function fillApplicationDetail(dto) {
            a_current = dto;
            af_student.setValue(dto.studentName + '（' + dto.studentNo + '）');
            af_program.setRawValue(Ext.String.htmlEncode(dto.programName));
            af_status.setRawValue(applicationStatusText(dto.status));
            af_revision.setValue('R' + dto.revision);
            af_amount.setValue(moneyText(dto.awardedAmount));
            af_created.setValue(timeText(dto.createdAt));
            af_reviewed.setValue(timeText(dto.reviewedAt));
            af_reason.setValue(dto.reason);
            applyApplicationState(dto.status);
            aCrumbCurrent.setHtml(Ext.String.htmlEncode(applicationHeadOf(dto)));
            ah_store.load();
        }

        function loadApplicationDetail(id, schoolId) {
            return Hui.util.Api.request({
                url: 'admin/school/aid/applications/' + id + '?schoolId=' + schoolId
            }).then(function (dto) {
                fillApplicationDetail(dto);
            }, function (error) {
                Ext.toast((error && error.title) || '详情读取失败 (' + error.status + ')');
                backToApplicationList();
            });
        }

        function afterApplicationMutation(id) {
            ReloadApplicationGrid();
            if (a_current && a_current.id === id) {
                loadApplicationDetail(id, a_current.schoolId);
            }
        }

        // 通过与驳回共用一个窗口：decision 由按下的按钮决定，不放在窗口里再选一次
        function openReviewDialog(target, decision) {
            var command = reviewCommands[decision],
                form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {anchor: '100%', labelWidth: 90, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield', fieldLabel: '申请',
                        value: Ext.String.htmlEncode(applicationHeadOf(target))
                    }, {
                        xtype: 'displayfield', fieldLabel: '状态迁移',
                        value: Ext.String.htmlEncode(statusLabel(applicationStatusMap, target.status) + '（' +
                            target.status + '） → ' + statusLabel(applicationStatusMap, command.to) + '（' + command.to + '）')
                    }, {
                        xtype: 'displayfield', fieldLabel: '当前版本',
                        value: 'R' + target.revision + ' 版；若在你打开之后别人已审定过，本次提交会被拒绝，需要重新打开这张单。'
                    }, {
                        name: 'reason', xtype: 'textarea', fieldLabel: decision === 'REJECT' ? '驳回原因' : '审定备注',
                        maxLength: 1000, height: 70, allowBlank: !command.reasonRequired,
                        blankText: command.label + '必须写明原因。', msgTarget: 'under',
                        emptyText: command.reasonRequired
                            ? '写明为什么驳回，这条会永久留在审定历史里。'
                            : '可空，填了会一并记入审定历史。'
                    }, {
                        xtype: 'displayfield', hideLabel: true, value: Ext.String.htmlEncode(command.tip)
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: command.label + '资助申请',
                width: 520,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消', handler: function () { win.close(); }
                }, {
                    text: '确认' + command.label,
                    handler: function (button) {
                        var basic = form.getForm(), values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('提交中...');

                        Hui.util.Api.request({
                            url: 'admin/school/aid/applications/' + target.id + '/review',
                            method: 'POST',
                            data: {
                                schoolId: target.schoolId,
                                commandId: newGuid(),
                                expectedRevision: target.revision,
                                decision: decision,
                                reason: values.reason ? values.reason.trim() : null
                            }
                        }).then(function (result) {
                            Ext.toast(result && result.replayed
                                ? '这条审定之前已经提交过，当前状态：' + statusLabel(applicationStatusMap, result.status)
                                : '已' + command.label + (result && result.awardedAmount
                                    ? '，发放 ' + moneyText(result.awardedAmount) + ' 元，当前版本 R' + result.revision
                                    : '，当前版本 R' + (result ? result.revision : target.revision + 1)));
                            win.close();
                            afterApplicationMutation(target.id);
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确认' + command.label);
                            Ext.toast((error && error.title) || '提交失败 (' + error.status + ')');
                        });
                    }
                }]
            });
            win.show();
        }
        //#endregion

        //#region 申请卡容器
        var ahSection = null,
            aDetailCard = null,
            a_current = null,
            a_listCard, a_cardContainer;

        function ensureApplicationCard() {
            if (aDetailCard) {
                return aDetailCard;
            }
            aDetailCard = Ext.create('Ext.panel.Panel', {
                scrollable: true,
                bodyPadding: '0 0 8',
                items: [{
                    xtype: 'panel',
                    ui: 'light',
                    collapsible: true,
                    height: 340,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">资助申请</div>',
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
                    items: [af_form]
                }, ahSection = Ext.create('Ext.panel.Panel', {
                    ui: 'light',
                    collapsible: true,
                    height: 300,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">审定历史</div>',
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
                    layout: 'fit',
                    items: [ah_grid]
                })],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'bottom',
                    cls: 'hui-action-toolbar',
                    items: ['->', aBack, aRefresh, '-', aApprove, aReject]
                }]
            });
            a_cardContainer.add(aDetailCard);
            return aDetailCard;
        }

        function openApplicationDetail(record) {
            ensureApplicationCard();
            aCrumbBar.setHidden(false);
            a_cardContainer.setActiveItem(aDetailCard);
            loadApplicationDetail(record.get('id'), record.get('schoolId'));
        }

        function backToApplicationList() {
            aCrumbBar.setHidden(true);
            a_cardContainer.setActiveItem(a_listCard);
        }

        function ReloadApplicationGrid() {
            if (A_S_School.getValue()) {
                a_store.loadPage(a_store.currentPage || 1);
            }
        }

        function SearchApplications() {
            if (!A_S_School.getValue()) {
                Ext.toast('请先选择学校');
                return;
            }
            a_store.loadPage(1);
        }

        function ResetApplications() {
            A_S_School.reset();
            A_S_Status.reset();
            A_S_Program.setValue('');
            A_S_Student.setValue('');
            A_S_Program.getStore().loadData([{value: '', text: '全部项目'}]);
            A_S_Student.getStore().loadData([{value: '', text: '全部学生'}]);
            a_store.removeAll();
            aLoadError.setHidden(true);
        }

        a_listCard = Ext.create('Ext.panel.Panel', {
            layout: {type: 'vbox', align: 'stretch'},
            items: [Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [A_S_School, A_S_Program, A_S_Student, A_S_Status,
                    Ext.create('Ext.button.Button', {
                        text: '查询', iconCls: 'x-fa fa-search', ui: 'default-toolbar', handler: SearchApplications
                    }),
                    Ext.create('Ext.button.Button', {
                        text: '重置', iconCls: 'x-fa fa-undo', ui: 'default-toolbar', handler: ResetApplications
                    })]
            }), aLoadError, {
                xtype: 'panel',
                cls: 'hui-grid-card',
                border: false,
                flex: 1,
                layout: 'fit',
                items: [a_grid],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'top',
                    ui: 'transparent',
                    cls: 'hui-action-toolbar',
                    items: [{
                        xtype: 'label',
                        cls: 'hui-cell-sub',
                        text: '双击一行进单据；只有待审定的申请能通过或驳回。申请由学生在用户端提交，管理端没有新增与删除入口。'
                    }]
                }]
            }]
        });
        //#endregion

        //#region 组装：每个页签都是"列表 ↔ 单据"同屏
        p_cardContainer = Ext.create('Ext.container.Container', {
            layout: 'card', flex: 1, items: [p_listCard]
        });
        a_cardContainer = Ext.create('Ext.container.Container', {
            layout: 'card', flex: 1, items: [a_listCard]
        });
        //#endregion

        me.items = [{
            xtype: 'tabpanel',
            border: false,
            flex: 1,
            margin: 0,
            plain: true,
            minTabWidth: 40,
            resizeTabs: true,
            items: [{
                title: '资助项目',
                layout: {type: 'vbox', align: 'stretch'},
                items: [pCrumbBar, p_cardContainer]
            }, {
                title: '资助申请',
                layout: {type: 'vbox', align: 'stretch'},
                items: [aCrumbBar, a_cardContainer]
            }]
        }];

        p_grid.on('rowdblclick', function (view, record) {
            openProgramDetail(record);
        });
        p_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10),
                act;

            if (!target) {
                return;
            }
            act = target.getAttribute('data-act');
            if (act === 'open' || act === 'edit') {
                openProgramDetail(record);
            } else {
                openProgramCommand(plainOf(record), act === 'publish' ? 'PUBLISH' : 'CLOSE');
            }
        });

        a_grid.on('rowdblclick', function (view, record) {
            openApplicationDetail(record);
        });
        a_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10),
                act;

            if (!target) {
                return;
            }
            act = target.getAttribute('data-act');
            if (act === 'open') {
                openApplicationDetail(record);
            } else if (act === 'approve' || act === 'reject') {
                openReviewDialog(plainOf(record), act === 'approve' ? 'APPROVE' : 'REJECT');
            }
        });

        me.callParent(arguments);

        me.on('afterrender', loadSources, me, {single: true});
    }
});
