Ext.define('Hui.view.school.teaching.Offering', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-teaching-offering',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 开课计划：字段与 Core 的 SchoolCourseOfferingDto / SaveSchoolCourseOfferingInput 对齐（teaching 首张页）。
    // schoolScoped；无单条 GET，编辑用行回填；列表按 CreatedAt 倒序（不是编码升序，与 academic 六页不同）。
    // 四条外键都只要求"属于本校"，服务端一律不看 Enabled，也不校验课程自己的开课院系与这里选的院系是否一致。
    // 编码与状态都走 NormalizeCode（Trim+大写）；周次 1-60 且结束周不得早于开始周；删除只拦教学班引用。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            termMap = {},
            termRows = [],
            deptMap = {},
            deptRows = [],
            courseMap = {},
            courseRows = [];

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

        function deptText(value) {
            return deptMap[value] ? Ext.String.htmlEncode(deptMap[value]) : unknownText('未知学院/系部');
        }

        function courseText(value) {
            return courseMap[value] ? Ext.String.htmlEncode(courseMap[value]) : unknownText('未知课程');
        }

        function weekText(value, meta, record) {
            return record.get('startWeek') + ' - ' + record.get('endWeek');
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
            S_Department = Ext.create('Ext.form.field.ComboBox', {
                width: 160,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学院/系部'}]},
                value: ''
            }),
            S_Course = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部课程'}]},
                value: ''
            }),
            S_Status = Ext.create('Hui.component.ClearText', {
                // Core 对开课状态没有取值常量（只有 DDL 默认 DRAFT），所以过滤框给文本而不是封闭下拉
                width: 120,
                emptyText: '开课状态',
                selectOnFocus: true
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 180,
                emptyText: '开课编码 / 名称',
                selectOnFocus: true
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                termId: S_Term.getValue() || '',
                departmentId: S_Department.getValue() || '',
                courseId: S_Course.getValue() || '',
                status: (S_Status.getValue() || '').trim(),
                keyword: (S_Keyword.getValue() || '').trim()
            };
        }
        //#endregion

        //#region 候选构造
        // allText 非空即查询条（带"全部X"、未选不过滤），为空即编辑窗（限本校）
        function termOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(termRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.academicYear + ' 第' + item.semester + '学期'});
                }
            });
            return list;
        }

        function deptOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(deptRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        function courseOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(courseRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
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

        // 学期、院系、课程三者都只跟随学校
        S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            reseed(S_Term, termOptions(schoolId, '全部学期'), S_Term.getValue());
            reseed(S_Department, deptOptions(schoolId, '全部学院/系部'), S_Department.getValue());
            reseed(S_Course, courseOptions(schoolId, '全部课程'), S_Course.getValue());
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
            fields: ['id', 'schoolId', 'termId', 'departmentId', 'courseId', 'code', 'name', 'capacity',
                'startWeek', 'endWeek', 'enrollmentEnabled', 'status', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/teaching/offerings'),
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
                text: '开课学院/系部',
                dataIndex: 'departmentId',
                width: 130,
                renderer: deptText
            }, {
                text: '课程',
                dataIndex: 'courseId',
                width: 150,
                renderer: courseText
            }, {
                text: '开课编码',
                dataIndex: 'code',
                width: 110
            }, {
                text: '开课名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 170
            }, {
                text: '容量',
                dataIndex: 'capacity',
                width: 60,
                align: 'right'
            }, {
                text: '起止周',
                dataIndex: 'startWeek',
                width: 80,
                align: 'center',
                renderer: weekText
            }, {
                text: '开放选课',
                dataIndex: 'enrollmentEnabled',
                width: 80,
                renderer: function (value) {
                    return value ? '<span class="hui-tag hui-tag-ok">开放</span>' : '<span class="hui-cell-sub">未开放</span>';
                }
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 90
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
            S_Status.reset();
            S_Keyword.reset();
            reseed(S_Term, termOptions('', '全部学期'), '');
            reseed(S_Department, deptOptions('', '全部学院/系部'), '');
            reseed(S_Course, courseOptions('', '全部课程'), '');
            Search();
        }

        // 候选：学校 + 全校学期/院系/课程（四张清单都按 500 条一次取回，页内按学校切分）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/terms?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/org/departments?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/courses?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                termRows = (results[1] && results[1].items) || [];
                deptRows = (results[2] && results[2].items) || [];
                courseRows = (results[3] && results[3].items) || [];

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
                deptMap = {};
                Ext.each(deptRows, function (item) {
                    deptMap[item.id] = item.name;
                });
                courseMap = {};
                Ext.each(courseRows, function (item) {
                    courseMap[item.id] = item.name;
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，开课计划照常浏览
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
                    name: 'departmentId',
                    fieldLabel: '开课学院/系部',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择学院/系部（限本校）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'courseId',
                    fieldLabel: '课程',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择课程（限本校）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'code',
                    fieldLabel: '开课编码',
                    allowBlank: false,
                    maxLength: 50,
                    emptyText: '同一学期内不能重复'
                }, {
                    name: 'name',
                    fieldLabel: '开课名称',
                    allowBlank: false,
                    maxLength: 150
                }, {
                    name: 'capacity',
                    fieldLabel: '容量',
                    xtype: 'numberfield',
                    minValue: 0,
                    maxValue: 10000,
                    decimalPrecision: 0,
                    allowBlank: false,
                    blankText: '容量为 0-10000 的整数（0 表示不限）'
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
                }, {
                    name: 'status',
                    fieldLabel: '开课状态',
                    allowBlank: false,
                    maxLength: 20,
                    emptyText: '填 DRAFT（草稿）或 PUBLISHED（已发布）'
                }, {
                    name: 'enrollmentEnabled',
                    fieldLabel: '开放选课',
                    xtype: 'checkbox',
                    boxLabel: '允许学生选入本课程的教学班',
                    inputValue: true,
                    uncheckedValue: false
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                school = form.down('[name=schoolId]'),
                term = form.down('[name=termId]'),
                department = form.down('[name=departmentId]'),
                course = form.down('[name=courseId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 三项都只跟学校：换学校先重取候选，掉出候选的旧值清掉，否则必被服务端外键校验拒掉
            school.on('select', function (combo, selected) {
                var schoolId = selected[0].get('value');

                reseed(term, termOptions(schoolId, ''), term.getValue());
                reseed(department, deptOptions(schoolId, ''), department.getValue());
                reseed(course, courseOptions(schoolId, ''), course.getValue());
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑开课计划 · ' + record.get('code') : '新增开课计划',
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
                    text: '保存',
                    handler: function (button) {
                        Save(win, record, button, form);
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    schoolId: record.get('schoolId'),
                    code: record.get('code'),
                    name: record.get('name'),
                    capacity: record.get('capacity'),
                    startWeek: record.get('startWeek'),
                    endWeek: record.get('endWeek'),
                    status: record.get('status'),
                    enrollmentEnabled: record.get('enrollmentEnabled')
                });
                reseed(term, termOptions(record.get('schoolId'), ''), '');
                reseed(department, deptOptions(record.get('schoolId'), ''), '');
                reseed(course, courseOptions(record.get('schoolId'), ''), '');
                term.setValue(record.get('termId'));
                department.setValue(record.get('departmentId'));
                course.setValue(record.get('courseId'));
            } else {
                var presetSchoolId = S_School.getValue() || '';

                form.getForm().setValues({
                    schoolId: presetSchoolId || null,
                    startWeek: 1,
                    endWeek: 18,
                    capacity: 0,
                    status: 'DRAFT'
                });
                if (presetSchoolId) {
                    reseed(term, termOptions(presetSchoolId, ''), '');
                    reseed(department, deptOptions(presetSchoolId, ''), '');
                    reseed(course, courseOptions(presetSchoolId, ''), '');
                    // 查询条已选中的三项带进新增窗，省去重选
                    term.setValue(S_Term.getValue() || null);
                    department.setValue(S_Department.getValue() || null);
                    course.setValue(S_Course.getValue() || null);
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
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/teaching/offerings/save',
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
            Ext.Msg.confirm('删除开课计划',
                '确定删除开课计划「' + Ext.String.htmlEncode(record.get('code') + ' ' + record.get('name')) +
                '」？已建教学班的开课计划不能删除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/teaching/offerings/' + record.get('id'),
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
                text: '新增开课计划',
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
            items: [S_School, S_Term, S_Department, S_Course, S_Status, S_Keyword, searchBtn, resetBtn]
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
