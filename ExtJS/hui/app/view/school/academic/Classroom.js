Ext.define('Hui.view.school.academic.Classroom', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-academic-classroom',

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

    // 教室维护：字段与 Core 的 SchoolClassroomDto / SaveSchoolClassroomInput 对齐。
    // schoolScoped（页级"学校"下拉作上下文）；无单条 GET，编辑用行回填。列表按教学楼再教室号升序。
    // CampusId 必填且必须属于所选学校（Core 先 EnsureSchool 再校验校区）。
    // 重复判定是「校区 + 教学楼 + 教室号」，不是学校维度，所以跨校区可以重名。
    // ClassroomType 可空且服务端只 trim 不转大写（与课程类型不同）；删除是纯删除，不校验排课引用。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            campusMap = {},
            campusRows = [];

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : '<span class="hui-cell-sub">（未知学校）</span>';
        }

        function campusText(value) {
            return campusMap[value] ? Ext.String.htmlEncode(campusMap[value]) : '<span class="hui-cell-sub">（未知校区）</span>';
        }

        //#region 查询控件
        var S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 190,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学校'}]},
                value: ''
            }),
            S_Campus = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部校区'}]},
                value: ''
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '教学楼 / 教室号 / 名称',
                selectOnFocus: true
            }),
            S_Enabled = Ext.create('Ext.form.field.ComboBox', {
                width: 100,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'true', text: '启用'}, {value: 'false', text: '停用'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                schoolId: S_School.getValue() || '',
                campusId: S_Campus.getValue() || '',
                keyword: (S_Keyword.getValue() || '').trim(),
                enabled: S_Enabled.getValue() === undefined ? '' : S_Enabled.getValue()
            };
        }

        // 查询条的校区候选跟随学校；清空学校则回到"全部"
        function refreshQueryCampuses(schoolId) {
            var list = [{value: '', text: '全部校区'}];

            Ext.each(campusRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            S_Campus.getStore().loadData(list);
            if (S_Campus.getValue() && !Ext.Array.contains(list.map(function (item) {
                return item.value;
            }), S_Campus.getValue())) {
                S_Campus.setValue('');
            }
        }

        S_School.on('select', function (combo, selected) {
            refreshQueryCampuses(selected[0].get('value'));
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
            fields: ['id', 'schoolId', 'campusId', 'buildingName', 'roomNo', 'name', 'capacity', 'classroomType', 'enabled'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/academic/classrooms'),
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
                text: '校区',
                dataIndex: 'campusId',
                width: 120,
                renderer: campusText
            }, {
                text: '教学楼',
                dataIndex: 'buildingName',
                width: 110,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '教室号',
                dataIndex: 'roomNo',
                width: 90
            }, {
                text: '教室名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 170
            }, {
                text: '容量',
                dataIndex: 'capacity',
                width: 60,
                align: 'right'
            }, {
                text: '类型',
                dataIndex: 'classroomType',
                width: 110,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                }
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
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
            S_Campus.setValue('');
            S_Keyword.reset();
            S_Enabled.reset();
            refreshQueryCampuses('');
            Search();
        }

        // 候选：学校（回显/编辑来源）+ 全校校区（校区列回显、过滤与编辑来源）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/org/campuses?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];

                campusRows = (results[1] && results[1].items) || [];

                schoolMap = {};
                schoolCandidates = [{value: '', text: '全部学校'}];
                Ext.each(schools, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    schoolMap[item.id] = text;
                    schoolCandidates.push({value: item.id, text: text});
                });
                S_School.getStore().loadData(schoolCandidates);

                campusMap = {};
                Ext.each(campusRows, function (item) {
                    campusMap[item.id] = item.name;
                });
                refreshQueryCampuses(S_School.getValue() || '');
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，教室本身照常浏览
            });
        }

        // 校区是必填项，候选只给本校的；Core 会拒绝跨校校区
        function campusCandidatesFor(schoolId) {
            var list = [];

            Ext.each(campusRows, function (item) {
                if (item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 90,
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
                    name: 'campusId',
                    fieldLabel: '所属校区',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择所属校区',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'buildingName',
                    fieldLabel: '教学楼',
                    allowBlank: false,
                    maxLength: 100
                }, {
                    name: 'roomNo',
                    fieldLabel: '教室号',
                    allowBlank: false,
                    maxLength: 50
                }, {
                    name: 'name',
                    fieldLabel: '教室名称',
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
                    blankText: '容量为 0-10000 的整数'
                }, {
                    name: 'classroomType',
                    fieldLabel: '教室类型',
                    emptyText: '可空，如 MULTIMEDIA / LAB',
                    maxLength: 30
                }, {
                    name: 'enabled',
                    fieldLabel: '状态',
                    xtype: 'checkbox',
                    boxLabel: '启用',
                    inputValue: true,
                    uncheckedValue: false
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                school = form.down('[name=schoolId]'),
                campus = form.down('[name=campusId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 换学校就重取本校校区，原值不在候选里就清掉让用户重选
            school.on('select', function (combo, selected) {
                var keep = campus.getValue();

                campus.getStore().loadData(campusCandidatesFor(selected[0].get('value')));
                if (keep && !campus.store.findRecord('value', keep)) {
                    campus.setValue(null);
                }
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑教室 · ' + record.get('buildingName') + ' ' + record.get('roomNo') : '新增教室',
                width: 480,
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
                    buildingName: record.get('buildingName'),
                    roomNo: record.get('roomNo'),
                    name: record.get('name'),
                    capacity: record.get('capacity'),
                    classroomType: record.get('classroomType') || '',
                    enabled: record.get('enabled')
                });
                campus.getStore().loadData(campusCandidatesFor(record.get('schoolId')));
                campus.setValue(record.get('campusId'));
            } else {
                form.getForm().setValues({
                    schoolId: S_School.getValue() || null,
                    capacity: 0,
                    enabled: true
                });
                if (S_School.getValue()) {
                    campus.getStore().loadData(campusCandidatesFor(S_School.getValue()));
                }
                if (S_Campus.getValue()) {
                    campus.setValue(S_Campus.getValue());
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
            if (!values.classroomType) {
                values.classroomType = null;
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/academic/classrooms/save',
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
            Ext.Msg.confirm('删除教室',
                '确定删除教室「' + Ext.String.htmlEncode(record.get('buildingName') + ' ' + record.get('roomNo')) + '」？删除后不可恢复，已经排上的课不会自动清理。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/academic/classrooms/' + record.get('id'),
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
                text: '新增教室',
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
            items: [S_School, S_Campus, S_Keyword, S_Enabled, searchBtn, resetBtn]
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
