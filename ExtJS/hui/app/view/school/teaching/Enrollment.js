Ext.define('Hui.view.school.teaching.Enrollment', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-teaching-enrollment',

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

    // 选课：契约源 SchoolTeachingAdminController.enrollments 段 + SchoolTeachingAdminService.EnrollAsync/DropEnrollmentAsync。
    // school_teaching_class_student 表不带学校列，所以列表没有 schoolId 过滤；基类的 keyword/enabled 服务端也不用。
    // 没有编辑也没有删除：改学生只能退课后重新选课（POST enrollments 会把 DROPPED 行翻回 ACTIVE 并复用原 id）。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            classMap = {},
            classRows = [],
            studentMap = {},
            studentRows = [],
            offeringRows = [];

        function unknownText(label) {
            return '<span class="hui-cell-sub">（' + label + '）</span>';
        }

        function classText(value) {
            return classMap[value] ? Ext.String.htmlEncode(classMap[value]) : unknownText('未知教学班');
        }

        function studentText(value) {
            return studentMap[value] ? Ext.String.htmlEncode(studentMap[value]) : unknownText('未知学生');
        }

        // 学校列取自教学班行：选课记录本身不带学校，跨校记录靠这里看得出归属
        function schoolTextByClass(value) {
            var row = Ext.Array.findBy(classRows, function (item) {
                return item.id === value;
            });

            if (!row) {
                return unknownText('未知教学班');
            }
            return schoolMap[row.schoolId] ? Ext.String.htmlEncode(schoolMap[row.schoolId]) : unknownText('未知学校');
        }

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        // 状态值域写在源码里：EnrollAsync 只写 ACTIVE、DropEnrollmentAsync 只写 DROPPED，所以出封闭下拉；
        // 存量脏值仍原样显示，不假装看得懂
        function statusText(value) {
            if (value === 'ACTIVE') {
                return '<span class="hui-tag hui-tag-ok">在选</span>';
            }
            if (value === 'DROPPED') {
                return '<span class="hui-cell-sub">已退课</span>';
            }
            return Ext.String.htmlEncode(String(value));
        }

        // Core 的两个分支条件是 status == 'ACTIVE' 与 status == 'DROPPED'；存量脏值走"重新选课"，会被翻回 ACTIVE
        function actionText(value, meta, record) {
            return record.get('status') === 'ACTIVE'
                ? '<a class="hui-link" data-act="drop">退课</a>'
                : '<a class="hui-link" data-act="reenroll">重新选课</a>';
        }

        //#region 查询控件
        var S_Class = Ext.create('Ext.form.field.ComboBox', {
                width: 200,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部教学班'}]},
                value: ''
            }),
            S_Student = Ext.create('Ext.form.field.ComboBox', {
                width: 180,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学生'}]},
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'ACTIVE', text: '在选'}, {value: 'DROPPED', text: '已退课'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                teachingClassId: S_Class.getValue() || '',
                studentId: S_Student.getValue() || '',
                status: S_Status.getValue() || ''
            };
        }
        //#endregion

        //#region 候选构造
        function offeringOf(classRow) {
            return Ext.Array.findBy(offeringRows, function (item) {
                return item.id === classRow.offeringId;
            });
        }

        // 查询条列全部教学班：开课计划后来关掉选课，历史选课记录仍然要能按班筛
        function classOptions(allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(classRows, function (item) {
                list.push({value: item.id, text: item.name + '（' + item.code + '）'});
            });
            return list;
        }

        // 新增选课只列"开课计划已开放选课"的教学班：这是服务端 EnrollAsync 的第一条业务校验
        function openClassOptions() {
            var list = [];

            Ext.each(classRows, function (item) {
                if (offeringOf(item) && offeringOf(item).enrollmentEnabled) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        // 学生必须属于所选教学班的学校且启用，所以新增窗候选跟随教学班；
        // 查询条列全部学生（含停用），否则历史选课记录按人筛不到
        function studentOptions(schoolId, allText, onlyEnabled) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(studentRows, function (item) {
                if (onlyEnabled && !item.enabled) {
                    return;
                }
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.studentNo + '）'});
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
            fields: ['id', 'teachingClassId', 'studentId', 'status', 'enrolledAt', 'droppedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/teaching/enrollments'),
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
                text: '教学班',
                dataIndex: 'teachingClassId',
                width: 190,
                renderer: classText
            }, {
                // 两列都读 teachingClassId：列布局按 layoutKey>layoutId>itemId>dataIndex 认列身份，
                // dataIndex 重复时后让位的一列会变成不受管列，所以这里显式给 itemId
                text: '所属学校',
                itemId: 'enrollSchoolOfTeachingClass',
                dataIndex: 'teachingClassId',
                width: 150,
                renderer: schoolTextByClass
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
                text: '选课时间',
                dataIndex: 'enrolledAt',
                width: 140,
                renderer: fmtDateTime
            }, {
                text: '退课时间',
                dataIndex: 'droppedAt',
                width: 140,
                renderer: fmtDateTime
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
            S_Class.setValue('');
            S_Student.setValue('');
            S_Status.setValue('');
            Search();
        }

        // 候选：学校 + 教学班 + 开课计划（判是否开放选课）+ 学生（判学校与启用），四张清单各按 500 条一次取回
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/classes?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/teaching/offerings?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/students?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                classRows = (results[1] && results[1].items) || [];
                offeringRows = (results[2] && results[2].items) || [];
                studentRows = (results[3] && results[3].items) || [];

                schoolMap = {};
                Ext.each(schools, function (item) {
                    schoolMap[item.id] = item.name + '（' + item.code + '）';
                });
                classMap = {};
                Ext.each(classRows, function (item) {
                    classMap[item.id] = item.name;
                });
                studentMap = {};
                Ext.each(studentRows, function (item) {
                    studentMap[item.id] = item.name + '（' + item.studentNo + '）';
                });
                reseed(S_Class, classOptions('全部教学班'), '');
                reseed(S_Student, studentOptions('', '全部学生'), '');
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，选课记录照常浏览
            });
        }

        function classRowOf(id) {
            return Ext.Array.findBy(classRows, function (item) {
                return item.id === id;
            });
        }

        function openEnrollDialog() {
            var form = Ext.create({
                    xtype: 'form',
                    bodyPadding: 16,
                    defaults: {
                        anchor: '100%',
                        labelWidth: 90,
                        msgTarget: 'under'
                    },
                    items: [{
                        name: 'teachingClassId',
                        fieldLabel: '教学班',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择已开放选课的教学班',
                        store: {fields: ['value', 'text'], data: openClassOptions()}
                    }, {
                        fieldLabel: '所属学校',
                        xtype: 'displayfield',
                        value: '选定教学班后自动带出'
                    }, {
                        name: 'studentId',
                        fieldLabel: '学生',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择学生（限该教学班所属学校且启用）',
                        store: {fields: ['value', 'text'], data: []}
                    }]
                }),
                teachingClass = form.down('[name=teachingClassId]'),
                student = form.down('[name=studentId]'),
                schoolLabel = form.down('displayfield'),
                presetClassId = S_Class.getValue() || '',
                presetRow = classRowOf(presetClassId),
                win;

            // 查询条已选中的教学班若在开放选课清单里就带进新增窗，省去重选
            if (presetClassId && teachingClass.store.findRecord('value', presetClassId)) {
                teachingClass.setValue(presetClassId);
                schoolLabel.setRawValue(Ext.String.htmlEncode(
                    (presetRow && schoolMap[presetRow.schoolId]) || '未知学校'));
                student.getStore().loadData(studentOptions(presetRow.schoolId, '', true));
            }

            teachingClass.on('select', function (combo, selected) {
                var row = classRowOf(selected[0].get('value'));

                reseed(student, studentOptions(row.schoolId, '', true), student.getValue());
                schoolLabel.setRawValue(Ext.String.htmlEncode(schoolMap[row.schoolId] || '未知学校'));
            });

            win = Ext.create('Ext.window.Window', {
                title: '新增选课',
                width: 460,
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
                    text: '提交选课',
                    handler: function (button) {
                        SubmitEnroll(win, button, form);
                    }
                }]
            });

            win.show();
        }

        function SubmitEnroll(win, button, form) {
            var basic = form.getForm(),
                values;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            button.setDisabled(true).setText('提交中...');

            Hui.util.Api.request({
                url: 'admin/school/teaching/enrollments',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('选课成功');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('提交选课');
                Ext.toast(error.title || '选课失败 (' + error.status + ')');
            });
        }

        function Drop(record) {
            Ext.Msg.confirm('退课',
                '确定让学生「' + Ext.String.htmlEncode(studentMap[record.get('studentId')] || '未知学生') +
                '」退出教学班「' + Ext.String.htmlEncode(classMap[record.get('teachingClassId')] || '未知教学班') +
                '」？退课后名额即释放，可重新选课。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/teaching/enrollments/' + record.get('id') + '/drop',
                        method: 'POST'
                    }).then(function () {
                        Ext.toast('已退课');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '退课失败 (' + error.status + ')');
                    });
                });
        }

        function ReEnroll(record) {
            var values = {
                teachingClassId: record.get('teachingClassId'),
                studentId: record.get('studentId')
            };

            Ext.Msg.confirm('重新选课',
                '确定让学生「' + Ext.String.htmlEncode(studentMap[values.studentId] || '未知学生') +
                '」重新选入教学班「' + Ext.String.htmlEncode(classMap[values.teachingClassId] || '未知教学班') +
                '」？重新选课会沿用原记录并更新选课时间。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/teaching/enrollments',
                        method: 'POST',
                        data: values
                    }).then(function () {
                        Ext.toast('已重新选课');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '重新选课失败 (' + error.status + ')');
                    });
                });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'drop') {
                Drop(record);
            } else {
                ReEnroll(record);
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
                text: '新增选课',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: openEnrollDialog
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Class, S_Student, S_Status, searchBtn, resetBtn]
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
