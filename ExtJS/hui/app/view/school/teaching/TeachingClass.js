Ext.define('Hui.view.school.teaching.TeachingClass', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-teaching-class',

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

    // 教学班：字段与 Core 的 SchoolTeachingClassDto / SaveSchoolTeachingClassInput 对齐。
    // schoolScoped；无单条 GET，编辑用行回填；列表按 CreatedAt 倒序；实体无 Enabled 列，故无启用状态条件与列。
    // 与开课计划页相反：任课教师必须"本校 + 启用"；开课计划必须同时属于所选学校与学期（服务端按 TermId 比对）。
    // SaveClassAsync 首行不 EnsureSchool，学校 ID 错也命中「开课计划不存在或与学校、学期不一致。」
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            termMap = {},
            termRows = [],
            offeringMap = {},
            offeringRows = [],
            teacherMap = {},
            teacherRows = [];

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

        function offeringText(value) {
            return offeringMap[value] ? Ext.String.htmlEncode(offeringMap[value]) : unknownText('未知开课计划');
        }

        function teacherText(value) {
            return teacherMap[value] ? Ext.String.htmlEncode(teacherMap[value]) : unknownText('未知教师');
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
            S_Offering = Ext.create('Ext.form.field.ComboBox', {
                width: 190,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部开课计划'}]},
                value: ''
            }),
            S_Teacher = Ext.create('Ext.form.field.ComboBox', {
                width: 150,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部任课教师'}]},
                value: ''
            }),
            S_Status = Ext.create('Hui.component.ClearText', {
                // Core 对教学班状态没有取值常量（只有 DDL 默认 ACTIVE），过滤框给文本而不是封闭下拉
                width: 120,
                emptyText: '教学班状态',
                selectOnFocus: true
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 170,
                emptyText: '教学班编码 / 名称',
                selectOnFocus: true
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                termId: S_Term.getValue() || '',
                offeringId: S_Offering.getValue() || '',
                teacherId: S_Teacher.getValue() || '',
                status: (S_Status.getValue() || '').trim(),
                keyword: (S_Keyword.getValue() || '').trim()
            };
        }
        //#endregion

        //#region 候选构造
        function termOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(termRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.academicYear + ' 第' + item.semester + '学期'});
                }
            });
            return list;
        }

        // 开课计划受学校和学期双重约束，换学期必须重取，否则必被服务端「开课计划不存在或与学校、学期不一致。」拒掉
        function offeringOptions(schoolId, termId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(offeringRows, function (item) {
                if ((!schoolId || item.schoolId === schoolId) && (!termId || item.termId === termId)) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        // 查询条不限停用教师（历史记录仍要能按人筛），编辑窗只给启用教师
        function teacherOptions(schoolId, allText, onlyEnabled) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(teacherRows, function (item) {
                if (onlyEnabled && !item.enabled) {
                    return;
                }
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

        S_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            reseed(S_Term, termOptions(schoolId, '全部学期'), S_Term.getValue());
            reseed(S_Offering, offeringOptions(schoolId, S_Term.getValue(), '全部开课计划'), S_Offering.getValue());
            reseed(S_Teacher, teacherOptions(schoolId, '全部任课教师'), S_Teacher.getValue());
        });

        S_Term.on('select', function (combo, selected) {
            reseed(S_Offering, offeringOptions(S_School.getValue(), selected[0].get('value'), '全部开课计划'),
                S_Offering.getValue());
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
            fields: ['id', 'schoolId', 'termId', 'offeringId', 'teacherId', 'code', 'name', 'capacity',
                'status', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/teaching/classes'),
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
                text: '开课计划',
                dataIndex: 'offeringId',
                width: 170,
                renderer: offeringText
            }, {
                text: '任课教师',
                dataIndex: 'teacherId',
                width: 130,
                renderer: teacherText
            }, {
                text: '教学班编码',
                dataIndex: 'code',
                width: 120
            }, {
                text: '教学班名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 170
            }, {
                text: '容量',
                dataIndex: 'capacity',
                width: 60,
                align: 'right'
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
            reseed(S_Offering, offeringOptions('', '', '全部开课计划'), '');
            reseed(S_Teacher, teacherOptions('', '全部任课教师'), '');
            Search();
        }

        // 候选：学校 + 全校学期/开课计划/教师（三张清单都按 500 条一次取回，页内按学校与学期切分）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/academic/terms?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/offerings?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/teachers?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                termRows = (results[1] && results[1].items) || [];
                offeringRows = (results[2] && results[2].items) || [];
                teacherRows = (results[3] && results[3].items) || [];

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
                offeringMap = {};
                Ext.each(offeringRows, function (item) {
                    offeringMap[item.id] = item.name;
                });
                teacherMap = {};
                Ext.each(teacherRows, function (item) {
                    teacherMap[item.id] = item.name + '（' + item.employeeNo + '）';
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，教学班照常浏览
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
                    name: 'offeringId',
                    fieldLabel: '开课计划',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择开课计划（限本校本学期）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'teacherId',
                    fieldLabel: '任课教师',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择任课教师（限本校且启用）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'code',
                    fieldLabel: '教学班编码',
                    allowBlank: false,
                    maxLength: 50,
                    emptyText: '同一学期内不能重复'
                }, {
                    name: 'name',
                    fieldLabel: '教学班名称',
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
                    name: 'status',
                    fieldLabel: '教学班状态',
                    allowBlank: false,
                    maxLength: 20,
                    emptyText: '填 ACTIVE（进行中）或 CLOSED（已结班）'
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                school = form.down('[name=schoolId]'),
                term = form.down('[name=termId]'),
                offering = form.down('[name=offeringId]'),
                teacher = form.down('[name=teacherId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 学期与教师只跟学校，开课计划跟学校+学期；换上级就重取候选并清掉掉出的旧值
            school.on('select', function (combo, selected) {
                var schoolId = selected[0].get('value');

                reseed(term, termOptions(schoolId, ''), term.getValue());
                reseed(offering, offeringOptions(schoolId, term.getValue(), ''), offering.getValue());
                reseed(teacher, teacherOptions(schoolId, '', true), teacher.getValue());
            });

            term.on('select', function (combo, selected) {
                reseed(offering, offeringOptions(school.getValue(), selected[0].get('value'), ''), offering.getValue());
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑教学班 · ' + record.get('code') : '新增教学班',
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
                var rowTeacherId = record.get('teacherId'),
                    rowTeacher = Ext.Array.findBy(teacherRows, function (item) {
                        return item.id === rowTeacherId;
                    }),
                    // 停用教师不能从候选里抹掉：抹掉就成了空白下拉，用户不知道该重选哪一项
                    teacherList = teacherOptions(record.get('schoolId'), '', true);

                form.getForm().setValues({
                    schoolId: record.get('schoolId'),
                    code: record.get('code'),
                    name: record.get('name'),
                    capacity: record.get('capacity'),
                    status: record.get('status')
                });
                if (rowTeacher && !rowTeacher.enabled) {
                    teacherList.push({
                        value: rowTeacher.id,
                        text: rowTeacher.name + '（' + rowTeacher.employeeNo + '，已停用，保存前需重选）'
                    });
                }
                reseed(term, termOptions(record.get('schoolId'), ''), '');
                reseed(offering, offeringOptions(record.get('schoolId'), record.get('termId'), ''), '');
                reseed(teacher, teacherList, '');
                term.setValue(record.get('termId'));
                offering.setValue(record.get('offeringId'));
                teacher.setValue(rowTeacherId);
            } else {
                var presetSchoolId = S_School.getValue() || '';

                form.getForm().setValues({
                    schoolId: presetSchoolId || null,
                    capacity: 0,
                    status: 'ACTIVE'
                });
                if (presetSchoolId) {
                    reseed(term, termOptions(presetSchoolId, ''), '');
                    reseed(offering, offeringOptions(presetSchoolId, S_Term.getValue(), ''), '');
                    // 查询条允许筛停用教师，新增窗只给启用教师：旧值不在候选里就留空，不带着必被服务端拒的值提交
                    reseed(teacher, teacherOptions(presetSchoolId, '', true), '');
                    // 查询条已选中的三项带进新增窗，省去重选
                    term.setValue(S_Term.getValue() || null);
                    offering.setValue(S_Offering.getValue() || null);
                    if (teacher.store.findRecord('value', S_Teacher.getValue())) {
                        teacher.setValue(S_Teacher.getValue());
                    }
                }
            }
            win.show();
        }

        function Save(win, record, button, form) {
            var basic = form.getForm(),
                values,
                offering;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            values.id = record ? record.get('id') : null;

            // 服务端把容量归给「开课计划容量」这一条 403，这里按同一口径预拦，避免整窗填完才被拒
            offering = Ext.Array.findBy(offeringRows, function (item) {
                return item.id === values.offeringId;
            });
            if (offering && offering.capacity > 0 && Number(values.capacity) > offering.capacity) {
                Ext.toast('教学班容量不能大于开课计划容量。');
                return;
            }

            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/teaching/classes/save',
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
            Ext.Msg.confirm('删除教学班',
                '确定删除教学班「' + Ext.String.htmlEncode(record.get('code') + ' ' + record.get('name')) +
                '」？已有课表或选课记录的教学班不能删除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/teaching/classes/' + record.get('id'),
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
                text: '新增教学班',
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
            items: [S_School, S_Term, S_Offering, S_Teacher, S_Status, S_Keyword, searchBtn, resetBtn]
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
