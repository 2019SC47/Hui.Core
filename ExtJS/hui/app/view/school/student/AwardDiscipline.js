Ext.define('Hui.view.school.student.AwardDiscipline', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-student-award-discipline',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.util.UserNames',
        'Ext.menu.Menu',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 学生奖惩按学校分页查询，支持草稿编辑、发布、撤销、取消和操作历史。
    // 学生与记录类型创建后不可修改；生命周期没有回退路径，全程不物理删除记录。
    // 发布、撤销和取消使用 commandId + expectedRevision 保证幂等与并发一致性。
    // 列表与单据共用 card 容器，写操作完成后统一回读服务端详情。
    initComponent: function () {
        var me = this,
            schoolCandidates = [],
            studentsBySchool = {},
            detailCard = null,
            historySection = null,
            current = null,
            recordTypes = {AWARD: '奖励', DISCIPLINE: '处分'},
            statusMap = {
                DRAFT: {text: '草稿', cls: 'hui-tag-off'},
                PUBLISHED: {text: '已发布', cls: 'hui-tag-ok'},
                REVOKED: {text: '已撤销', cls: 'hui-tag-warn'},
                CANCELLED: {text: '已取消', cls: 'hui-tag-off'}
            },
            // 三条命令共用同一确认窗口，仅状态目标与原因必填规则不同。
            commands = {
                PUBLISH: {label: '发布', endpoint: 'publish', reasonRequired: false, confirm: '确认发布',
                    to: 'PUBLISHED', tip: '发布即对学生本人可见；发布后这条记录不能再编辑，只能撤销。'},
                REVOKE: {label: '撤销', endpoint: 'revoke', reasonRequired: true, confirm: '确认撤销',
                    to: 'REVOKED', tip: '撤销只把已发布记录变为“已撤销”，原记录与历史都保留，撤销后不能恢复。'},
                CANCEL: {label: '取消', endpoint: 'cancel', reasonRequired: true, confirm: '确认取消',
                    to: 'CANCELLED', tip: '取消用于尚未发布的草稿，取消后不能恢复。'}
            },
            // 唯一的状态门控表；NEW 是页内伪状态（还没落库的空白单），其余四个与服务端 status 同名
            lifecycle = {
                NEW: {write: true, save: '保存草稿', publish: false, revoke: false, cancel: false, actions: false},
                DRAFT: {write: true, save: '保存修改', publish: true, revoke: false, cancel: true, actions: true},
                PUBLISHED: {write: false, save: null, publish: false, revoke: true, cancel: false, actions: true},
                REVOKED: {write: false, save: null, publish: false, revoke: false, cancel: false, actions: true},
                CANCELLED: {write: false, save: null, publish: false, revoke: false, cancel: false, actions: true}
            };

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

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(String(value)) : '—';
        }

        function userText(value) {
            return value ? Ext.String.htmlEncode(Hui.util.UserNames.text(value)) : unknownText('未记录');
        }

        // DateOnly 只截字符串显示，避免时区转换导致日期偏移。
        function dateText(value) {
            return value ? Ext.String.htmlEncode(String(value).slice(0, 10)) : '—';
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function statusText(value) {
            var item = statusMap[value];

            return item ? '<span class="hui-tag ' + item.cls + '">' + Ext.String.htmlEncode(item.text) + '</span>' +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>'
                : textOrDash(value);
        }

        function recordTypeText(value) {
            return Ext.String.htmlEncode(recordTypes[value] || '—') +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>';
        }

        function actionTypeText(value) {
            var known = {CREATE: '录入', EDIT: '编辑', PUBLISH: '发布', REVOKE: '撤销', CANCEL: '取消'};

            return Ext.String.htmlEncode(known[value] || '—') +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>';
        }

        // 学生列直接使用服务端投影中的学号与姓名。
        function studentText(value, meta, record) {
            return Ext.String.htmlEncode(record.get('studentName') + '（' + record.get('studentNo') + '）');
        }

        // 单据标题统一使用纯对象。
        function headOf(row) {
            return row.studentName + '（' + row.studentNo + '） · ' +
                (recordTypes[row.recordType] || row.recordType) + ' · ' + row.code + ' · ' + row.title;
        }

        function plainOf(record) {
            return record.getData();
        }

        // 命令确认窗口使用纯文本状态，不嵌入 Tag。
        function statusPlainText(value) {
            var item = statusMap[value];

            return (item ? item.text : value) + '（' + value + '）';
        }

        //#region 查询控件
        var S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 160,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '请选择学校'}]},
                value: ''
            }),
            S_Student = Ext.create('Ext.form.field.ComboBox', {
                width: 180,
                editable: true,
                forceSelection: true,
                anyMatch: true,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学生'}]},
                value: ''
            }),
            S_RecordType = Ext.create('Ext.form.field.ComboBox', {
                width: 140,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '奖励与处分'}, {value: 'AWARD', text: '奖励 AWARD'},
                        {value: 'DISCIPLINE', text: '处分 DISCIPLINE'}]
                },
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 140,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'DRAFT', text: '草稿 DRAFT'},
                        {value: 'PUBLISHED', text: '已发布 PUBLISHED'}, {value: 'REVOKED', text: '已撤销 REVOKED'},
                        {value: 'CANCELLED', text: '已取消 CANCELLED'}]
                },
                value: ''
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 170,
                emptyText: '标题 / 编号',
                maxLength: 200,
                selectOnFocus: true
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                studentId: S_Student.getValue() || '',
                recordType: S_RecordType.getValue() || '',
                status: S_Status.getValue() || '',
                keyword: (S_Keyword.getValue() || '').trim()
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

        // 新建只允许启用学生；查询与详情回显可包含历史学生。
        function studentOptions(schoolId, enabledOnly) {
            var list = [];

            Ext.each(studentsBySchool[schoolId] || [], function (item) {
                if (!enabledOnly || item.enabled) {
                    list.push({value: item.id, text: item.name + '（' + item.studentNo + '）'});
                }
            });
            return list;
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
                var items = (page && page.items) || [];

                studentsBySchool[schoolId] = items;
                return items;
            }, function () {
                // 学生名单拉不到只影响候选下拉，奖惩记录照常浏览。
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
            pageSize: 100,
            fields: ['id', 'schoolId', 'studentId', 'studentNo', 'studentName', 'recordType', 'code', 'title',
                'reason', 'effectiveDate', 'status', 'revision', 'createdBy', 'createdAt', 'publishedAt', 'revokedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/student/award-disciplines'),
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
                    if (!successful) {
                        showLoadError(Hui.util.Api.buildError(operation.getResponse()));
                        return;
                    }
                    hideLoadError();
                    // 录入人姓名回显要等名单，第一页常常比名单先到
                    Hui.util.UserNames.load(function () {
                        m_grid.getView().refresh();
                    });
                }
            }
        });

        // 行内动作统一由 lifecycle 决定。
        function actionText(value, meta, record) {
            var gate = lifecycle[record.get('status')] || lifecycle.NEW,
                sep = '<span class="hui-col-sep">|</span>',
                links = ['<a class="hui-link" data-act="open">打开</a>'];

            if (gate.write) {
                links.push('<a class="hui-link" data-act="edit">编辑</a>');
            }
            if (gate.publish) {
                links.push('<a class="hui-link" data-act="publish">发布</a>');
            }
            if (gate.revoke) {
                links.push('<a class="hui-link" data-act="revoke">撤销</a>');
            }
            if (gate.cancel) {
                links.push('<a class="hui-link" data-act="cancel">取消</a>');
            }
            if (links.length > 3) {
                return links.slice(0, 2).join(sep) + sep + '<a class="hui-link" data-act="more">更多</a>';
            }
            return links.join(sep);
        }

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
                text: '类型',
                dataIndex: 'recordType',
                width: 120,
                renderer: recordTypeText
            }, {
                text: '编号',
                dataIndex: 'code',
                width: 110,
                renderer: textOrDash
            }, {
                text: '名称',
                dataIndex: 'title',
                width: 180,
                renderer: textOrDash
            }, {
                // 事由使用剩余宽度。
                text: '事由',
                dataIndex: 'reason',
                flex: 1,
                renderer: textOrDash
            }, {
                text: '生效日期',
                dataIndex: 'effectiveDate',
                width: 100,
                renderer: dateText
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 140,
                renderer: statusText
            }, {
                text: '录入人',
                dataIndex: 'createdBy',
                width: 100,
                renderer: userText
            }, {
                text: '录入时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: timeText
            }, {
                text: '发布时间',
                dataIndex: 'publishedAt',
                width: 130,
                renderer: timeText
            }, {
                text: '撤销时间',
                dataIndex: 'revokedAt',
                width: 130,
                renderer: timeText
            }, {
                text: '操作', width: 140, menuDisabled: true,
                renderer: actionText
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 操作历史（单据卡的从属明细，与表头同屏）
        var d_store = Ext.create('Ext.data.JsonStore', {
                pageSize: 100,
                fields: ['id', 'actionType', 'commandId', 'expectedRevision', 'revision', 'status',
                    'reason', 'snapshot', 'operatorId', 'createdAt'],
                proxy: {
                    type: 'ajax',
                    // URL 按当前单据动态设置，一个 Store 服务所有记录。
                    url: '',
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
                        if (!current) {
                            return false;
                        }
                        store.proxy.url = Hui.util.Api.absUrl(
                            'admin/school/student/award-disciplines/' + current.id + '/actions');
                        Ext.apply(store.proxy.extraParams, {schoolId: current.schoolId});
                    },
                    load: function (store, rows, successful, operation) {
                        var error;

                        if (successful) {
                            return;
                        }
                        error = Hui.util.Api.buildError(operation.getResponse());
                        Ext.toast(error.title || '请求失败 (' + error.status + ')');
                    }
                }
            }),
            d_grid = Ext.create('Ext.grid.Panel', {
                cls: 'hui-erp-grid',
                border: false,
                flex: 1,
                sortableColumns: false,
                plugins: [{ ptype: 'pLayout', layoutKey: 'd_actions' }],
                store: d_store,
                viewConfig: {
                    emptyText: '该记录暂无操作历史',
                    stripeRows: true,
                    enableTextSelection: true
                },
                columns: [{
                    text: '动作',
                    dataIndex: 'actionType',
                    width: 110,
                    renderer: actionTypeText
                }, {
                    text: '版本',
                    dataIndex: 'expectedRevision',
                    width: 90,
                    align: 'center',
                    renderer: function (value, meta, row) {
                        // CREATE 的 expectedRevision 为 -1，其余操作展示前后版本。
                        return value === -1 ? '创建 → R' + row.get('revision')
                            : 'R' + value + ' → R' + row.get('revision');
                    }
                }, {
                    text: '操作后状态',
                    dataIndex: 'status',
                    width: 140,
                    renderer: statusText
                }, {
                    text: '操作人',
                    dataIndex: 'operatorId',
                    width: 110,
                    renderer: userText
                }, {
                    text: '原因',
                    dataIndex: 'reason',
                    width: 180,
                    renderer: textOrDash
                }, {
                    text: '当时快照',
                    dataIndex: 'snapshot',
                    flex: 1,
                    renderer: textOrDash
                }, {
                    text: '操作时间',
                    dataIndex: 'createdAt',
                    width: 130,
                    renderer: timeText
                }],
                bbar: {xtype: 'hui-paging'}
            });
        //#endregion

        //#region 单据
        var f_school = Ext.create('Ext.form.field.ComboBox', {
                fieldLabel: '学校', name: 'schoolId', columnWidth: 0.25, editable: false,
                queryMode: 'local', displayField: 'text', valueField: 'value',
                allowBlank: false, blankText: '请选择学校', msgTarget: 'under',
                store: {fields: ['value', 'text'], data: []}
            }),
            f_student = Ext.create('Ext.form.field.ComboBox', {
                fieldLabel: '学生', name: 'studentId', columnWidth: 0.25, editable: true, forceSelection: true,
                anyMatch: true, queryMode: 'local', displayField: 'text', valueField: 'value',
                allowBlank: false, blankText: '请选择学生（限本校启用学生）', msgTarget: 'under',
                emptyText: '请先选学校', store: {fields: ['value', 'text'], data: []}
            }),
            f_type = Ext.create('Ext.form.field.ComboBox', {
                fieldLabel: '记录类型', name: 'recordType', columnWidth: 0.25, editable: false,
                queryMode: 'local', displayField: 'text', valueField: 'value',
                allowBlank: false, blankText: '请选择奖励或处分', msgTarget: 'under',
                store: {fields: ['value', 'text'], data: [{value: 'AWARD', text: '奖励 AWARD'},
                    {value: 'DISCIPLINE', text: '处分 DISCIPLINE'}]}
            }),
            f_status = Ext.create('Ext.form.field.Display', {
                fieldLabel: '状态', columnWidth: 0.25, value: '—'
            }),
            f_code = Ext.create('Ext.form.field.Text', {
                fieldLabel: '编号', name: 'code', columnWidth: 0.25, maxLength: 50,
                allowBlank: false, blankText: '编号必填', msgTarget: 'under',
                emptyText: '编号重复不会报错，请自己把握'
            }),
            f_title = Ext.create('Ext.form.field.Text', {
                fieldLabel: '名称', name: 'title', columnWidth: 0.5, maxLength: 200,
                allowBlank: false, blankText: '名称必填', msgTarget: 'under',
                emptyText: '如“三好学生”或“警告处分”'
            }),
            f_date = Ext.create('Ext.form.field.Date', {
                fieldLabel: '生效日期', name: 'effectiveDate', columnWidth: 0.25, format: 'Y-m-d',
                allowBlank: false, blankText: '生效日期必填（yyyy-MM-dd）', msgTarget: 'under'
            }),
            f_rev = Ext.create('Ext.form.field.Display', {
                fieldLabel: '已修改次数', columnWidth: 0.25, value: '—'
            }),
            f_by = Ext.create('Ext.form.field.Display', {
                fieldLabel: '录入人', columnWidth: 0.25, value: '—'
            }),
            f_created = Ext.create('Ext.form.field.Display', {
                fieldLabel: '录入时间', columnWidth: 0.25, value: '—'
            }),
            f_published = Ext.create('Ext.form.field.Display', {
                fieldLabel: '发布时间', columnWidth: 0.25, value: '—'
            }),
            f_revoked = Ext.create('Ext.form.field.Display', {
                fieldLabel: '撤销时间', columnWidth: 0.25, value: '—'
            }),
            f_reason = Ext.create('Ext.form.field.TextArea', {
                fieldLabel: '事由', name: 'reason', columnWidth: 1, maxLength: 1000, height: 62,
                allowBlank: false, blankText: '事由必填', msgTarget: 'under',
                emptyText: '写明为什么给这个学生这条奖惩，学生本人发布后可见'
            }),
            noteField = Ext.create('Ext.form.field.Display', {
                hideLabel: true, columnWidth: 1
            }),
            // 学生与类型只在新增态开放。
            keyFields = [f_school, f_student, f_type],
            editFields = [f_code, f_title, f_date, f_reason],
            d_form = Ext.create('Ext.form.Panel', {
                cls: 'view-readonly-form',
                border: false,
                bodyPadding: '15 60 15 60',
                height: 372,
                scrollable: 'y',
                // 表头按一行四列的紧凑企业表单布局。
                defaults: {
                    labelWidth: 100,
                    labelAlign: 'right',
                    minHeight: 24,
                    margin: '0 40 0 0'
                },
                items: [{
                    xtype: 'fieldcontainer',
                    layout: 'column',
                    anchor: '100%',
                    margin: '15 0',
                    padding: '10 0',
                    defaults: {
                        labelWidth: 100,
                        labelAlign: 'right',
                        minHeight: 24,
                        margin: '0 40 0 0'
                    },
                    items: [f_school, f_student, f_type, f_status,
                        f_code, f_title, f_date,
                        f_rev, f_by, f_created, f_published,
                        f_revoked, f_reason, noteField]
                }]
            }),
            btnSave = Ext.create('Ext.button.Button', {
                text: '保存草稿',
                iconCls: 'x-fa fa-save',
                ui: 'default-toolbar',
                handler: saveDetail
            }),
            btnPublish = Ext.create('Ext.button.Button', {
                text: '发布',
                iconCls: 'x-fa fa-upload',
                ui: 'default-toolbar',
                handler: function () {
                    openCommandDialog(current, 'PUBLISH');
                }
            }),
            btnRevoke = Ext.create('Ext.button.Button', {
                text: '撤销',
                iconCls: 'x-fa fa-ban',
                ui: 'default-toolbar',
                handler: function () {
                    openCommandDialog(current, 'REVOKE');
                }
            }),
            btnCancelDraft = Ext.create('Ext.button.Button', {
                text: '取消草稿',
                iconCls: 'x-fa fa-times-circle',
                ui: 'default-toolbar',
                handler: function () {
                    openCommandDialog(current, 'CANCEL');
                }
            }),
            btnRefresh = Ext.create('Ext.button.Button', {
                text: '重新读取',
                iconCls: 'x-fa fa-refresh',
                ui: 'default-toolbar',
                handler: function () {
                    if (current) {
                        loadDetail(current.id, current.schoolId);
                    }
                }
            }),
            btnBack = Ext.create('Ext.button.Button', {
                text: '返回列表',
                iconCls: 'x-fa fa-list',
                ui: 'default-toolbar',
                handler: backToList
            }),
            crumbCurrent = Ext.create('Ext.Component', {
                cls: 'hui-crumb-current',
                html: '记录详情'
            }),
            crumbList = Ext.create('Ext.Component', {
                cls: 'hui-crumb-item',
                html: '学生奖惩记录',
                listeners: {
                    element: 'el',
                    click: backToList
                }
            }),
            crumbBar = Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-page-crumb',
                height: 32,
                padding: '0 6',
                hidden: true,
                items: [crumbList, {xtype: 'component', cls: 'hui-crumb-sep', html: '/'}, crumbCurrent, '->']
            });

        // 所有字段和按钮权限统一由 lifecycle 控制。
        function applyState(state) {
            var gate = lifecycle[state] || lifecycle.NEW;

            Ext.each(keyFields, function (field) {
                field.setReadOnly(state !== 'NEW');
            });
            Ext.each(editFields, function (field) {
                field.setReadOnly(!gate.write);
            });
            btnSave.setHidden(!gate.save);
            btnSave.setText(gate.save || '保存草稿');
            btnPublish.setHidden(!gate.publish);
            btnRevoke.setHidden(!gate.revoke);
            btnCancelDraft.setHidden(!gate.cancel);
            btnRefresh.setHidden(state === 'NEW');
            historySection.setHidden(!gate.actions);
            noteField.setValue(state === 'NEW'
                ? '新建后是草稿，学生本人看不到，发布后才可见。学生和记录类型定下就不能改，选错只能取消草稿重新录入。'
                : '状态迁移没有回头路，当前' + statusPlainText(state) + '。全程没有删除，错了靠撤销或取消并保留历史。');
        }

        function fillDetail(dto) {
            current = dto;
            f_school.getStore().loadData(schoolOptions());
            f_school.setValue(dto.schoolId);
            fetchStudents(dto.schoolId).then(function () {
                f_student.getStore().loadData(studentOptions(dto.schoolId, false));
                f_student.setValue(dto.studentId);
            });
            f_type.setValue(dto.recordType);
            f_code.setValue(dto.code);
            f_title.setValue(dto.title);
            f_date.setValue(dto.effectiveDate);
            f_reason.setValue(dto.reason);
            f_status.setRawValue(statusText(dto.status));
            f_rev.setValue('R' + dto.revision);
            f_by.setRawValue(userText(dto.createdBy));
            f_created.setValue(timeText(dto.createdAt));
            f_published.setValue(timeText(dto.publishedAt));
            f_revoked.setValue(timeText(dto.revokedAt));
            applyState(dto.status);
            crumbCurrent.setHtml(Ext.String.htmlEncode(headOf(dto)));
            d_store.loadPage(1);
        }

        function fillBlank() {
            var schoolId = S_School.getValue();

            current = null;
            d_form.getForm().reset();
            f_school.getStore().loadData(schoolOptions());
            f_student.getStore().loadData([]);
            if (schoolId) {
                f_school.setValue(schoolId);
                fetchStudents(schoolId).then(function () {
                    f_student.getStore().loadData(studentOptions(schoolId, true));
                });
            }
            f_status.setValue('草稿（未发布）');
            f_rev.setValue('—');
            f_by.setValue('—');
            f_created.setValue('—');
            f_published.setValue('—');
            f_revoked.setValue('—');
            f_date.setValue(new Date());
            applyState('NEW');
            crumbCurrent.setHtml('新增奖惩记录');
            d_store.removeAll();
        }

        // 写操作完成后统一回读详情，页面始终展示服务端已落库的数据。
        function loadDetail(id, schoolId) {
            return Hui.util.Api.request({
                url: 'admin/school/student/award-disciplines/' + id + '?schoolId=' + schoolId
            }).then(function (dto) {
                fillDetail(dto);
            }, function (error) {
                Ext.toast((error && error.title) || '详情读取失败 (' + error.status + ')');
                backToList();
            });
        }

        function ensureDetailCard() {
            if (detailCard) {
                return detailCard;
            }
            // 单据详情按表头与操作历史两个可折叠区块展示。
            detailCard = Ext.create('Ext.panel.Panel', {
                scrollable: true,
                bodyPadding: '0 0 8',
                items: [{
                    xtype: 'panel',
                    ui: 'light',
                    collapsible: true,
                    height: 412,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">奖惩记录</div>',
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
                    items: [d_form]
                }, historySection = Ext.create('Ext.panel.Panel', {
                    ui: 'light',
                    collapsible: true,
                    height: 330,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">操作历史</div>',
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
                    items: [d_grid]
                })],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'bottom',
                    cls: 'hui-action-toolbar',
                    items: ['->', btnBack, btnRefresh, '-', btnSave, btnPublish, btnRevoke, btnCancelDraft]
                }]
            });
            cardContainer.add(detailCard);
            return detailCard;
        }

        function openDetail(record) {
            ensureDetailCard();
            crumbBar.setHidden(false);
            cardContainer.setActiveItem(detailCard);
            if (record) {
                loadDetail(record.get('id'), record.get('schoolId'));
            } else {
                fillBlank();
            }
        }

        function backToList() {
            crumbBar.setHidden(true);
            cardContainer.setActiveItem(listCard);
        }

        function saveDetail(button) {
            var basic = d_form.getForm(),
                isNew = !current,
                record = current,
                payload;

            if (!basic.isValid()) {
                return;
            }
            // 日期从 datefield 直接取 Date 再格式化，避免 submitValue 类型差异。
            payload = {
                schoolId: f_school.getValue(),
                code: f_code.getValue(),
                title: f_title.getValue(),
                reason: f_reason.getValue(),
                effectiveDate: Ext.Date.format(f_date.getValue(), 'Y-m-d')
            };
            if (isNew) {
                payload.studentId = f_student.getValue();
                payload.recordType = f_type.getValue();
            } else {
                payload.expectedRevision = record.revision;
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/student/award-disciplines' + (isNew ? '' : '/' + record.id),
                method: isNew ? 'POST' : 'PUT',
                data: payload
            }).then(function (createdId) {
                Ext.toast(isNew ? '草稿已保存，发布后学生可见' : '已保存');
                button.setDisabled(false).setText(isNew ? '保存草稿' : '保存修改');
                ReloadGrid();
                loadDetail(isNew ? createdId : record.id, payload.schoolId);
            }).catch(function (error) {
                button.setDisabled(false).setText(isNew ? '保存草稿' : '保存修改');
                Ext.toast((error && error.title) || '保存失败 (' + error.status + ')');
            });
        }

        // 写完之后的收口：列表当前页与单据卡都要跟上，但不把人踢回列表
        function afterMutation(id) {
            ReloadGrid();
            if (current && current.id === id) {
                loadDetail(id, current.schoolId);
            }
        }
        //#endregion

        //#region 命令窗
        // 发布、撤销、取消共用一个短确认窗口。
        function openCommandDialog(target, actionType) {
            var command = commands[actionType],
                form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {
                        anchor: '100%',
                        labelWidth: 90,
                        msgTarget: 'under'
                    },
                    items: [{
                        xtype: 'displayfield',
                        fieldLabel: '记录',
                        value: Ext.String.htmlEncode(headOf(target))
                    }, {
                        xtype: 'displayfield',
                        fieldLabel: '状态迁移',
                        value: Ext.String.htmlEncode(statusPlainText(target.status) + ' → ' +
                            statusPlainText(command.to))
                    }, {
                        xtype: 'displayfield',
                        fieldLabel: '当前版本',
                        value: 'R' + target.revision + ' 版；若在你打开之后别人已改动，本次提交会被拒绝，需要重新打开这张单。'
                    }, {
                        name: 'reason',
                        fieldLabel: command === commands.PUBLISH ? '发布说明' : '处置原因',
                        xtype: 'textarea',
                        maxLength: 1000,
                        allowBlank: !command.reasonRequired,
                        blankText: command.label + '必须写明原因。',
                        height: 70,
                        emptyText: command.reasonRequired
                            ? '写明为什么撤销或取消，这条会永久留在操作历史。'
                            : '可空，会一并记入操作历史。'
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        value: command.tip
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: command.label + '奖惩记录',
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
                    text: command.confirm,
                    handler: function (button) {
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('提交中...');

                        Hui.util.Api.request({
                            url: 'admin/school/student/award-disciplines/' + target.id + '/' + command.endpoint,
                            method: 'POST',
                            data: {
                                schoolId: target.schoolId,
                                commandId: newGuid(),
                                expectedRevision: target.revision,
                                reason: values.reason ? values.reason.trim() : null
                            }
                        }).then(function (result) {
                            // 重放时版本不变，提示明确区分重复提交与首次成功。
                            Ext.toast(result && result.replayed
                                ? '这条操作之前已经提交过，当前状态：' + ((statusMap[result.status] || {text: result.status}).text)
                                : '已' + command.label + '，当前版本 R' + (result ? result.revision : target.revision + 1));
                            win.close();
                            afterMutation(target.id);
                        }).catch(function (error) {
                            button.setDisabled(false).setText(command.confirm);
                            Ext.toast((error && error.title) || '提交失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function showMoreMenu(record, x, y) {
            var row = plainOf(record),
                gate = lifecycle[row.status] || lifecycle.NEW,
                items = [];

            if (gate.publish) {
                items.push({text: '发布', handler: function () {
                    openCommandDialog(row, 'PUBLISH');
                }});
            }
            if (gate.cancel) {
                items.push({text: '取消草稿', handler: function () {
                    openCommandDialog(row, 'CANCEL');
                }});
            }
            items.push({text: '进单据看操作历史', handler: function () {
                openDetail(record);
            }});
            Ext.create('Ext.menu.Menu', {items: items}).showAt([x, y]);
        }

        // rowdblclick 的第一参数是 view，record 在第二位。
        m_grid.on('rowdblclick', function (view, record) {
            openDetail(record);
        });

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10),
                act;

            if (!target) {
                return;
            }
            act = target.getAttribute('data-act');
            if (act === 'more') {
                showMoreMenu(record, event.getPageX(), event.getPageY());
            } else if (act === 'open' || act === 'edit') {
                openDetail(record);
            } else {
                openCommandDialog(plainOf(record), act.toUpperCase());
            }
        });
        //#endregion

        //#region 工具条与卡片容器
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
                text: '新增奖惩记录',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openDetail(null);
                }
            }),
            queryBar = Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [S_School, S_Student, S_RecordType, S_Status, S_Keyword, searchBtn, resetBtn]
            }),
            listCard = Ext.create('Ext.panel.Panel', {
                layout: {
                    type: 'vbox',
                    align: 'stretch'
                },
                items: [queryBar, loadErrorCmp, {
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
                            text: '双击一行进单据；草稿可编辑、发布或取消；发布后只能撤销；已撤销与已取消都是终态，全程没有删除。'
                        }]
                    }]
                }]
            }),
            cardContainer = Ext.create('Ext.container.Container', {
                layout: 'card',
                flex: 1,
                items: [listCard]
            });
        //#endregion

        function Search() {
            if (!S_School.getValue()) {
                Ext.toast('请先选择学校');
                return;
            }
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_School.reset();
            S_RecordType.reset();
            S_Status.reset();
            S_Keyword.reset();
            S_Student.setValue('');
            S_Student.getStore().loadData([{value: '', text: '全部学生'}]);
            // 学校是硬条件，清空后退回空态，不发起查询。
            m_store.removeAll();
        }

        function loadSources() {
            return Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'})
                .then(function (page) {
                    schoolCandidates = [{value: '', text: '请选择学校'}];
                    Ext.each((page && page.items) || [], function (item) {
                        schoolCandidates.push({value: item.id, text: item.name + '（' + item.code + '）'});
                    });
                    S_School.getStore().loadData(schoolCandidates);
                }, function () {
                    // 候选拉不到只影响下拉与回显，已录入的筛选条件照常生效。
                });
        }

        me.items = [crumbBar, cardContainer];

        me.callParent(arguments);

        me.on('afterrender', loadSources, me, { single: true });
    }
});

