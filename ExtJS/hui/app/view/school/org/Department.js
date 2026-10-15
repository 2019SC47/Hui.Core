Ext.define('Hui.view.school.org.Department', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-org-department',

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

    // 学院/系部维护：字段与 Core 的 SchoolDepartmentDto / SaveSchoolDepartmentInput 对齐。
    // schoolScoped（页级"学校"下拉作上下文），可成树（parentId 限本校、Core 拒环）；无单条 GET，编辑用行回填。
    // DepartmentType Core 无固定枚举（服务只 ToUpper 存），故用文本框默认 COLLEGE，不臆造候选。删除有下级/业务数据引用检查。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [],
            deptMap = {},
            deptRows = [];

        function fmtDateTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : '<span class="hui-cell-sub">（未知学校）</span>';
        }

        function parentText(value) {
            return value ? (deptMap[value] ? Ext.String.htmlEncode(deptMap[value]) : '—') : '—';
        }

        //#region 查询控件
        var S_School = Ext.create('Ext.form.field.ComboBox', {
                width: 200,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部学校'}]},
                value: ''
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 180,
                emptyText: '编码 / 名称',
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
                keyword: (S_Keyword.getValue() || '').trim(),
                enabled: S_Enabled.getValue() === undefined ? '' : S_Enabled.getValue()
            };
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
            fields: ['id', 'schoolId', 'parentId', 'code', 'name', 'departmentType', 'sort', 'enabled', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/org/departments'),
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
                width: 170,
                renderer: schoolText
            }, {
                text: '上级',
                dataIndex: 'parentId',
                width: 150,
                renderer: parentText
            }, {
                text: '编码',
                dataIndex: 'code',
                width: 110
            }, {
                text: '名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 180
            }, {
                text: '类型',
                dataIndex: 'departmentType',
                width: 110
            }, {
                text: '排序',
                dataIndex: 'sort',
                width: 70,
                align: 'center'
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
            S_Keyword.reset();
            S_Enabled.reset();
            Search();
        }

        // 候选：学校（过滤/回显/编辑来源）+ 全校院系（父级回显与本校父级候选）
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/org/departments?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                var schools = (results[0] && results[0].items) || [];
                deptRows = (results[1] && results[1].items) || [];

                schoolMap = {};
                schoolCandidates = [{value: '', text: '全部学校'}];
                Ext.each(schools, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    schoolMap[item.id] = text;
                    schoolCandidates.push({value: item.id, text: text});
                });
                S_School.getStore().loadData(schoolCandidates);

                deptMap = {};
                Ext.each(deptRows, function (item) {
                    deptMap[item.id] = item.name;
                });
                m_grid.getView().refresh();
            }, function () {
                // 候选拉不到只影响回显与下拉，列表本身照常浏览
            });
        }

        function parentCandidatesFor(schoolId, excludeId) {
            var list = [{value: '', text: '（无，顶级）'}];

            Ext.each(deptRows, function (item) {
                if (item.schoolId === schoolId && item.id !== excludeId) {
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
                    name: 'parentId',
                    fieldLabel: '上级学院/系部',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {fields: ['value', 'text'], data: parentCandidatesFor(null, null)}
                }, {
                    name: 'code',
                    fieldLabel: '编码',
                    allowBlank: false,
                    maxLength: 40
                }, {
                    name: 'name',
                    fieldLabel: '名称',
                    allowBlank: false,
                    maxLength: 150
                }, {
                    name: 'departmentType',
                    fieldLabel: '类型',
                    allowBlank: false,
                    maxLength: 20
                }, {
                    name: 'sort',
                    fieldLabel: '排序',
                    xtype: 'numberfield',
                    minValue: 0,
                    decimalPrecision: 0,
                    allowBlank: false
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
                parent = form.down('[name=parentId]'),
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            // 换学校时重取本校父级候选（排除自身防环），保留当前父级值若仍有效
            school.on('select', function (combo, selected) {
                parent.getStore().removeAll();
                parent.getStore().loadData(parentCandidatesFor(selected[0].get('value'), isEdit ? record.get('id') : null));
                if (parent.getValue() && !parent.store.findRecord('value', parent.getValue())) {
                    parent.setValue('');
                }
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑学院/系部 · ' + record.get('code') : '新增学院/系部',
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
                    code: record.get('code'),
                    name: record.get('name'),
                    departmentType: record.get('departmentType'),
                    sort: record.get('sort'),
                    enabled: record.get('enabled')
                });
                parent.getStore().loadData(parentCandidatesFor(record.get('schoolId'), record.get('id')));
                parent.setValue(record.get('parentId') || '');
            } else {
                form.getForm().setValues({
                    schoolId: S_School.getValue() || null,
                    departmentType: 'COLLEGE',
                    sort: 0,
                    enabled: true
                });
                if (S_School.getValue()) {
                    parent.getStore().loadData(parentCandidatesFor(S_School.getValue(), null));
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
            if (!values.parentId) {
                values.parentId = null;
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/org/departments/save',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('保存成功');
                win.close();
                ReloadGrid();
                // 候选里的院系要跟着刷新，供父级下拉与回显使用
                loadSources();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        function DeleteGrid(record) {
            Ext.Msg.confirm('删除学院/系部',
                '确定删除「' + Ext.String.htmlEncode(record.get('name')) + '」？若有下级或业务数据将无法删除，可改为停用。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/org/departments/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
                        loadSources();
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
                text: '新增学院/系部',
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
            items: [S_School, S_Keyword, S_Enabled, searchBtn, resetBtn]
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
