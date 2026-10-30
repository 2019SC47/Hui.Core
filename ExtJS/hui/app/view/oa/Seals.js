Ext.define('Hui.view.oa.Seals', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-seals',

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

    // OA 印章台账（admin/oa/seals，business_system=oa）。Core 只有列表与 save 两个端点，
    // 没有删除、也没有单条详情，所以页面上不出这两个入口。
    // 编码在组织内唯一且保存时 Trim+ToUpper（OaSealAdminService.cs:43/48）；保管人必须是当前组织在职员工（state=1）。
    // 读取与保存同挂 oa.seal.manage（Core/sql/seed/043_oa_seal_permissions.sql:25-28 按 url 前缀归组），
    // 页面级没有第二个码可门控，所以新增/编辑按钮不按权限隐藏。
    initComponent: function () {
        var me = this,
            keeperCandidates = [];

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '编码 / 名称',
                selectOnFocus: true
            }),
            S_Enabled = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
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
                keyword: S_Keyword.getValue() || '',
                enabled: S_Enabled.getValue() || ''
            };
        }
        //#endregion

        //#region 表格
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'code', 'name', 'keeperEmployeeId', 'keeperName', 'enabled', 'revision', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/seals'),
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
                    Ext.apply(store.proxy.extraParams, GetSearch());
                }
            }
        });

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载印章',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '编码', dataIndex: 'code', width: 110
            }, {
                text: '名称', dataIndex: 'name', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                // 保管人姓名是服务端 LeftJoin 的结果（OaSealAdminService.cs:26-35），员工行没了就是 null
                text: '保管人', dataIndex: 'keeperName', width: 150, renderer: textOrDash
            }, {
                text: '状态', dataIndex: 'enabled', width: 80, renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '版本', dataIndex: 'revision', width: 70, align: 'center'
            }, {
                text: '创建时间', dataIndex: 'createdAt', width: 150, renderer: formatTime
            }, {
                text: '更新时间', dataIndex: 'updatedAt', width: 150, renderer: formatTime
            }, {
                text: '操作', width: 80, menuDisabled: true, renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 编辑窗口
        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 76,
                    msgTarget: 'under'
                },
                items: [{
                    name: 'code', fieldLabel: '编码', allowBlank: false, blankText: '请输入印章编码', maxLength: 40,
                    emptyText: '保存后自动转大写'
                }, {
                    name: 'name', fieldLabel: '名称', allowBlank: false, blankText: '请输入印章名称', maxLength: 100
                }, {
                    xtype: 'combobox', name: 'keeperEmployeeId', fieldLabel: '保管人', editable: false,
                    queryMode: 'local', displayField: 'text', valueField: 'value', forceSelection: true,
                    allowBlank: false, blankText: '请选择保管人',
                    store: {fields: ['value', 'text'], data: keeperCandidates}
                }, {
                    xtype: 'combobox', name: 'enabled', fieldLabel: '状态', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value',
                    store: {fields: ['value', 'text'], data: [{value: true, text: '启用'}, {value: false, text: '停用'}]},
                    value: true
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑印章 · ' + Ext.String.htmlEncode(record.get('code')) : '新增印章',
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
                        var basic = form.getForm(),
                            values;
                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        values.id = isEdit ? record.get('id') : null;
                        // 版本随列表下发，保存时原样带回：Core 把它写进条件更新的 WHERE，不符就是那句版本已变化
                        values.expectedRevision = isEdit ? record.get('revision') : 0;
                        button.setDisabled(true).setText('保存中...');
                        Hui.util.Api.request({url: 'admin/oa/seals/save', method: 'POST', data: values})
                            .then(function () {
                                Ext.toast('保存成功');
                                win.close();
                                ReloadGrid();
                            })
                            .catch(function (error) {
                                button.setDisabled(false).setText('保存');
                                Ext.toast((error && error.title) || '保存失败 (' + error.status + ')');
                            });
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    code: record.get('code'), name: record.get('name'),
                    keeperEmployeeId: record.get('keeperEmployeeId'), enabled: record.get('enabled')
                });
            }
            win.show();
        }
        //#endregion

        //#region 各种方法
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_Keyword.reset();
            S_Enabled.reset();
            Search();
        }

        // 保管人存的是 SEmployee.Id，候选按当前组织在职员工取（EmployeeService.cs:16 的 orgId 是可选条件，
        // 不传就是全组织，会把别的公司的人摆进下拉里让服务端一句拒掉）
        function loadKeepers() {
            return Hui.util.Api.request({
                url: 'admin/system/employees?orgId=' + encodeURIComponent(Hui.util.Session.getOrgId()) +
                    '&state=1&pageIndex=1&pageSize=200'
            }).then(function (page) {
                keeperCandidates = [];
                Ext.each((page && page.items) || [], function (emp) {
                    keeperCandidates.push({value: emp.id, text: emp.name + '（' + emp.employeeNo + '）'});
                });
            }, function () {
                // 候选拉不到只影响保管人下拉，台账照常浏览
            });
        }
        //#endregion

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);
            if (target && target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            }
        });

        //#region 主面板
        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Enabled, {
                text: '查询',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: Search
            }, {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: Reset
            }]
        }, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: [{
                    text: '新增印章',
                    iconCls: 'x-fa fa-plus',
                    ui: 'default-toolbar',
                    handler: function () {
                        openEditor(null);
                    }
                }, '->', {
                    text: '刷新列表',
                    iconCls: 'x-fa fa-rotate',
                    ui: 'default-toolbar',
                    handler: ReloadGrid
                }]
            }],
            items: [m_grid]
        }];

        me.on('afterrender', loadKeepers, me, {single: true});

        me.callParent(arguments);
    }
});
