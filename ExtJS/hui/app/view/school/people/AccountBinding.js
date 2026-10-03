Ext.define('Hui.view.school.people.AccountBinding', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-people-account-binding',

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

    // 师生账号绑定：契约源 SchoolPeopleAdminController 的 account-bindings 段三个端点
    // （GET account-bindings、POST account-bindings/save、DELETE account-bindings/{id}）
    // + SchoolAccountBindingAdminService。
    // SchoolAccountBindingQuery 继承的是 PageRequest（不是 SchoolAdminQuery 也不是 SchoolScopedAdminQuery）：
    // 只有 schoolId?/userId?/subjectType?/enabled? 四个条件，**没有 keyword 也没有 subjectId**，
    // 所以查询条就这四项、不给关键字框也不给"身份主体"筛选（服务端不认）。排序 CreatedAt desc；投影 8 列，
    // 与 teaching-operation 各页相反，CreatedAt 与 UpdatedAt 都下发。
    // 🔴 SubjectType 的值域写在源码里（type is not ("TEACHER" or "STUDENT")）→ 封闭下拉；
    //    而且**列表端点也跑这条判定**：subjectType 传非法值不是空页而是 403「身份类型仅支持 TEACHER / STUDENT。」
    // 🔴 与考勤/请假不同，这张页三件齐全：入参带可空 Id（有真编辑）、有 DELETE，
    //    且更新是**整行覆盖五列**（含学校与账号），没有"定位键锁死"那套限制。
    // save 顺序：NormalizeType → 主体存在且同校（**不看教师/学生是否启用**，停用教师照样绑）→
    //    给了 Id 而记录不存在 → 同(学校,账号,类型) 已占用 → 同(类型,主体) 已占用（**这条不判学校**）。
    // delete 是纯 DELETE FROM：不查引用、不判存在，未命中也 200，所以确认框不许写"有引用会被拦"。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            teacherMap = {},
            studentMap = {},
            teacherRows = [],
            studentRows = [],
            typeOptions = [{value: '', text: '全部身份类型'}, {value: 'TEACHER', text: '教师 TEACHER'},
                {value: 'STUDENT', text: '学生 STUDENT'}],
            typeNames = {TEACHER: '教师', STUDENT: '学生'};

        function unknownText(label) {
            return '<span class="hui-cell-sub">（' + label + '）</span>';
        }

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : unknownText('未知学校');
        }

        // 平台账号只有 GUID 下发，名字靠 Hui.util.UserNames 映射（未加载完或名单里没有时回显 GUID）
        function userText(value) {
            return value ? Ext.String.htmlEncode(Hui.util.UserNames.text(value)) : '—';
        }

        function typeText(value) {
            return typeNames[value] ? Ext.String.htmlEncode(typeNames[value]) +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>'
                : Ext.String.htmlEncode(String(value));
        }

        // 主体先按行上的类型选族，再在族内找名字；类型是脏值时两边都查一遍，不把已有信息丢掉
        function subjectText(value, meta, record) {
            var type = record.get('subjectType'),
                name = type === 'TEACHER' ? teacherMap[value] : type === 'STUDENT' ? studentMap[value]
                    : teacherMap[value] || studentMap[value];

            return name ? Ext.String.htmlEncode(name) : (value ? Ext.String.htmlEncode(String(value)) : '—');
        }

        function enabledText(value) {
            return value ? '启用' : '<span class="hui-cell-sub">停用</span>';
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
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
            S_User = Hui.util.UserNames.combo({width: 190, emptyText: '平台账号'}),
            S_Type = Ext.create('Ext.form.field.ComboBox', {
                width: 160,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: typeOptions},
                value: ''
            }),
            S_Enabled = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部状态'},
                    {value: 'true', text: '启用'}, {value: 'false', text: '停用'}]},
                value: ''
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                userId: S_User.getValue() || '',
                subjectType: S_Type.getValue() || '',
                enabled: S_Enabled.getValue() || ''
            };
        }
        //#endregion

        //#region 候选构造
        // 主体候选只按"学校 + 类型"取，因为服务端就只判这两条，不看启用
        function subjectOptions(type, schoolId) {
            var rows = type === 'TEACHER' ? teacherRows : type === 'STUDENT' ? studentRows : [],
                list = [];

            Ext.each(rows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id,
                        text: item.name + '（' + (item.employeeNo || item.studentNo) + '）'});
                }
            });
            return list;
        }

        // keep 只在"打开窗时要保住行上原值"时给；不给就把已有值清掉，别让上一个学校/上一个族的 id 留在框里
        function reseed(combo, list, keep, keepMissing) {
            combo.getStore().loadData(list);
            if (keep && combo.store.findRecord('value', keep)) {
                return false;
            }
            if (keep && keepMissing) {
                combo.getStore().add({value: keep, text: '原绑定主体（不在当前候选内，改选或清空都会覆盖）'});
                return false;
            }
            if (!combo.getValue()) {
                return false;
            }
            combo.setValue('');
            return true;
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
            pageSize: 20,
            fields: ['id', 'schoolId', 'userId', 'subjectType', 'subjectId', 'enabled', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/people/account-bindings'),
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
                    showLoadError(Hui.util.Api.buildError(operation.getResponse()));
                }
            }
        });

        function actionText() {
            return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                '<a class="hui-link" data-act="delete">删除</a>';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            store: m_store,
            viewConfig: {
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
                text: '平台账号',
                dataIndex: 'userId',
                width: 150,
                renderer: userText
            }, {
                text: '身份类型',
                dataIndex: 'subjectType',
                width: 130,
                renderer: typeText
            }, {
                text: '身份主体',
                dataIndex: 'subjectId',
                width: 160,
                renderer: subjectText
            }, {
                text: '启用',
                dataIndex: 'enabled',
                width: 80,
                renderer: enabledText
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 125,
                renderer: timeText
            }, {
                text: '更新时间',
                dataIndex: 'updatedAt',
                width: 125,
                renderer: timeText
            }, {
                text: '操作', width: 100, menuDisabled: true,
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
            S_User.setValue('');
            S_Type.setValue('');
            S_Enabled.setValue('');
            Search();
        }

        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/teachers?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/students?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                teacherRows = (results[1] && results[1].items) || [];
                studentRows = (results[2] && results[2].items) || [];

                schoolMap = {};
                schoolCandidates = [];
                Ext.each(schools, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    schoolMap[item.id] = text;
                    schoolCandidates.push({value: item.id, text: text});
                });
                S_School.getStore().loadData([{value: '', text: '全部学校'}].concat(schoolCandidates));

                teacherMap = {};
                studentMap = {};
                Ext.each(teacherRows, function (item) {
                    teacherMap[item.id] = item.name + '（' + item.employeeNo + '）';
                });
                Ext.each(studentRows, function (item) {
                    studentMap[item.id] = item.name + '（' + item.studentNo + '）';
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，绑定关系照常浏览
            });
        }

        // 新增与编辑同一个窗：入参带可空 Id，且服务端整行覆盖，所以六项都能改
        function openBindingDialog(record) {
            var isEdit = !!record,
                // 平台账号用公共薄件：可搜索、按姓名本地过滤，交上去的是 GUID
                U_User = Hui.util.UserNames.combo({
                    name: 'userId',
                    fieldLabel: '平台账号',
                    anchor: '100%',
                    msgTarget: 'under',
                    allowBlank: false,
                    blankText: '请选择平台账号',
                    emptyText: '按姓名搜索'
                }),
                presetSchoolId = isEdit ? record.get('schoolId') : (S_School.getValue() || ''),
                presetType = isEdit ? record.get('subjectType') : (S_Type.getValue() || ''),
                form = Ext.create({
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
                        store: {fields: ['value', 'text'], data: schoolCandidates}
                    }, U_User, {
                        name: 'subjectType',
                        fieldLabel: '身份类型',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择身份类型（服务端只认 TEACHER / STUDENT）',
                        store: {fields: ['value', 'text'], data: [
                            {value: 'TEACHER', text: '教师 TEACHER'},
                            {value: 'STUDENT', text: '学生 STUDENT'}]}
                    }, {
                        name: 'subjectId',
                        fieldLabel: '身份主体',
                        xtype: 'combo',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择身份主体（限所选学校的教师或学生）',
                        store: {fields: ['value', 'text'], data: []}
                    }, {
                        name: 'enabled',
                        fieldLabel: '启用',
                        xtype: 'checkbox',
                        inputValue: true,
                        uncheckedValue: false,
                        checked: true
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        value: '保存是整行覆盖：学校、账号、类型、主体、启用五项一起写回。' +
                            '服务端另有条唯一性校验——同一账号在同一学校只能绑一个同类型身份，' +
                            '同一个教师或学生也只能绑一个平台账号（这条不区分学校）。'
                    }]
                }),
                school = form.down('[name=schoolId]'),
                type = form.down('[name=subjectType]'),
                subject = form.down('[name=subjectId]'),
                win;

            // 候选只按"学校 + 类型"取；keep 只在打开窗时有值，那是要保住行上已绑的主体
            function reseedSubject(keep) {
                var cleared = reseed(subject, subjectOptions(type.getValue(), school.getValue()), keep, !!keep);

                if (cleared) {
                    Ext.toast('身份主体不在新的候选内，已清空，请重新选择');
                }
            }

            // 用户主动换学校或换类型：跨学校或跨族的旧主体必然被服务端拒，直接清掉不猜
            school.on('select', function () {
                reseedSubject(null);
            });
            type.on('select', function () {
                reseedSubject(null);
            });

            Hui.util.UserNames.fillCombo(U_User);

            if (isEdit) {
                school.setValue(record.get('schoolId'));
                type.setValue(record.get('subjectType'));
                reseedSubject(record.get('subjectId'));
                subject.setValue(record.get('subjectId'));
                Hui.util.UserNames.load(function () {
                    U_User.setValue(record.get('userId'));
                });
                form.down('[name=enabled]').setValue(!!record.get('enabled'));
            } else {
                if (presetSchoolId) {
                    school.setValue(presetSchoolId);
                }
                if (presetType) {
                    type.setValue(presetType);
                }
                reseedSubject(null);
            }

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑账号绑定' : '新增账号绑定',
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
                    text: '保存',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('保存中...');

                        Hui.util.Api.request({
                            url: 'admin/school/people/account-bindings/save',
                            method: 'POST',
                            data: {
                                // 可空 Guid 一律交 null 而不是省略，也不交空串（空串是模型绑定 400）
                                id: isEdit ? record.get('id') : null,
                                schoolId: values.schoolId,
                                userId: values.userId,
                                subjectType: values.subjectType,
                                subjectId: values.subjectId,
                                enabled: values.enabled === true
                            }
                        }).then(function () {
                            Ext.toast('绑定已保存');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('保存');
                            Ext.toast(error.title || '保存失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function removeBinding(record) {
            Ext.Msg.confirm('删除账号绑定',
                '删除后该账号在这个学校身份立即解绑。服务端不校验引用、也不判断记录是否存在，删除不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/people/account-bindings/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('绑定已删除');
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
                openBindingDialog(record);
            } else if (target.getAttribute('data-act') === 'delete') {
                removeBinding(record);
            }
        });
        //#endregion

        //#region 工具条与主面板
        var addBtn = Ext.create('Ext.button.Button', {
                text: '新增绑定',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openBindingDialog(null);
                }
            }),
            searchBtn = Ext.create('Ext.button.Button', {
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
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_School, S_User, S_Type, S_Enabled, searchBtn, resetBtn]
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

        me.on('afterrender', function () {
            loadSources();
            Hui.util.UserNames.fillCombo(S_User);
            Hui.util.UserNames.load(function () {
                m_grid.getView().refresh();
            });
        }, me, { single: true });
    }
});
