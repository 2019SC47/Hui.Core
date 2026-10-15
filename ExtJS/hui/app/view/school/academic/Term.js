Ext.define('Hui.view.school.academic.Term', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-academic-term',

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

    // 学期维护：字段与 Core 的 SchoolTermDto / SaveSchoolTermInput 对齐。
    // schoolScoped（页级"学校"下拉作上下文）；无单条 GET，编辑用行回填。列表按开始日期倒序。
    // StartDate / EndDate 是 DateOnly，收发都按 yyyy-MM-dd，不带时间。
    // 当前学期走独立高风险端点 terms/{id}/current（Core 在同一事务里清掉本校其他当前学期）；
    // 表单里的当前标记只读，但 save 仍无条件写 IsCurrent，所以保存时按原行值回传。删除只拦资助项目引用（无单条停用端点）。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            schoolCandidates = [];

        // Core 的 Semester 只有 [Range(1, 4)] 数字，没有名称常量，这里按数字做展示文案
        function semesterText(value) {
            return value ? '第' + value + '学期' : '—';
        }

        function dateText(value) {
            return value ? Ext.String.htmlEncode(String(value)) : '—';
        }

        function schoolText(value) {
            return schoolMap[value] ? Ext.String.htmlEncode(schoolMap[value]) : '<span class="hui-cell-sub">（未知学校）</span>';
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
                emptyText: '学年 / 学期名称',
                selectOnFocus: true
            }),
            S_Current = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部学期'}, {value: 'true', text: '当前学期'}, {value: 'false', text: '非当前'}]
                },
                value: ''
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
                isCurrent: S_Current.getValue() === undefined ? '' : S_Current.getValue(),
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
            fields: ['id', 'schoolId', 'academicYear', 'semester', 'name', 'startDate', 'endDate', 'isCurrent', 'enabled'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/academic/terms'),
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
                text: '学年',
                dataIndex: 'academicYear',
                width: 110
            }, {
                text: '学期',
                dataIndex: 'semester',
                width: 90,
                align: 'center',
                renderer: semesterText
            }, {
                text: '学期名称',
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 180
            }, {
                text: '开始日期',
                dataIndex: 'startDate',
                width: 100,
                align: 'center',
                renderer: dateText
            }, {
                text: '结束日期',
                dataIndex: 'endDate',
                width: 100,
                align: 'center',
                renderer: dateText
            }, {
                text: '当前',
                dataIndex: 'isCurrent',
                width: 80,
                renderer: function (value) {
                    return value ? '<span class="hui-tag hui-tag-ok">当前</span>' : '<span class="hui-cell-sub">—</span>';
                }
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '操作', width: 160, menuDisabled: true,
                renderer: function (value, meta, record) {
                    // 停用学期 Core 直接拒（「停用学期不能设为当前学期。」），已是当前的行再点是无操作，都不给入口
                    return (record.get('enabled') && !record.get('isCurrent') ?
                            '<a class="hui-link" data-act="current">设为当前</a><span class="hui-col-sep">|</span>' : '') +
                        '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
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
            S_Current.setValue('');
            S_Enabled.reset();
            Search();
        }

        function loadSchools() {
            return Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}).then(function (result) {
                var rows = (result && result.items) || [];

                schoolMap = {};
                schoolCandidates = [{value: '', text: '全部学校'}];
                Ext.each(rows, function (item) {
                    var text = item.name + '（' + item.code + '）';

                    schoolMap[item.id] = text;
                    schoolCandidates.push({value: item.id, text: text});
                });
                S_School.getStore().loadData(schoolCandidates);
                m_grid.getView().refresh();
            }, function () {
                // 学校清单拉不到只影响回显与下拉，学期本身照常浏览
            });
        }

        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 80,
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
                    name: 'academicYear',
                    fieldLabel: '学年',
                    allowBlank: false,
                    maxLength: 20,
                    emptyText: '如 2026-2027'
                }, {
                    name: 'semester',
                    fieldLabel: '学期',
                    xtype: 'combo',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    blankText: '请选择学期',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: 1, text: '第一学期'}, {value: 2, text: '第二学期'},
                            {value: 3, text: '第三学期'}, {value: 4, text: '第四学期'}]
                    }
                }, {
                    name: 'name',
                    fieldLabel: '学期名称',
                    allowBlank: false,
                    maxLength: 100
                }, {
                    name: 'startDate',
                    fieldLabel: '开始日期',
                    xtype: 'datefield',
                    format: 'Y-m-d',
                    submitFormat: 'Y-m-d',
                    allowBlank: false,
                    blankText: '请选择开始日期'
                }, {
                    name: 'endDate',
                    fieldLabel: '结束日期',
                    xtype: 'datefield',
                    format: 'Y-m-d',
                    submitFormat: 'Y-m-d',
                    allowBlank: false,
                    blankText: '请选择结束日期'
                }, {
                    name: 'isCurrent',
                    fieldLabel: '当前学期',
                    xtype: 'checkbox',
                    boxLabel: '本校当前学期（切换请走列表"设为当前"）',
                    inputValue: true,
                    uncheckedValue: false,
                    disabled: true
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
                win;

            school.getStore().loadData(Ext.Array.filter(schoolCandidates, function (item) {
                return item.value !== '';
            }));

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑学期 · ' + record.get('academicYear') : '新增学期',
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
                    text: '保存',
                    handler: function (button) {
                        Save(win, record, button, form);
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    schoolId: record.get('schoolId'),
                    academicYear: record.get('academicYear'),
                    semester: record.get('semester'),
                    name: record.get('name'),
                    startDate: record.get('startDate'),
                    endDate: record.get('endDate'),
                    isCurrent: record.get('isCurrent'),
                    enabled: record.get('enabled')
                });
            } else {
                form.getForm().setValues({
                    schoolId: S_School.getValue() || null,
                    semester: 1,
                    enabled: true
                });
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
            // isCurrent 在表单里只作展示（禁用项不进 getValues），而 Core 的 save 无条件写 IsCurrent：
            // 不补回原值会把当前学期悄悄摘掉，所以编辑一律回传行上的值，新增固定 false。
            values.isCurrent = record ? !!record.get('isCurrent') : false;
            // getValues 返回 submitValue 字符串；DateOnly 必须从 datefield 取 Date 再格式化。
            values.startDate = Ext.Date.format(basic.findField('startDate').getValue(), 'Y-m-d');
            values.endDate = Ext.Date.format(basic.findField('endDate').getValue(), 'Y-m-d');
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/school/academic/terms/save',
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
            Ext.Msg.confirm('删除学期',
                '确定删除学期「' + Ext.String.htmlEncode(record.get('academicYear') + ' ' + semesterText(record.get('semester'))) +
                '」？学期若已有关联资助项目将无法删除，可改为停用。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/academic/terms/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }

        function SetCurrent(record) {
            Ext.Msg.confirm('设为当前学期',
                '确定把「' + Ext.String.htmlEncode(record.get('academicYear') + ' ' + semesterText(record.get('semester'))) +
                '」设为本校当前学期？同一学校只会保留一个当前学期，其他学期的当前标记会被取消。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/school/academic/terms/' + record.get('id') + '/current',
                        method: 'POST'
                    }).then(function () {
                        Ext.toast('已设为当前学期');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '设置失败 (' + error.status + ')');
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
            } else if (target.getAttribute('data-act') === 'current') {
                SetCurrent(record);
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
                text: '新增学期',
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
            items: [S_School, S_Keyword, S_Current, S_Enabled, searchBtn, resetBtn]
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

        me.on('afterrender', loadSchools, me, { single: true });
    }
});
