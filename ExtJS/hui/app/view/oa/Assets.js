Ext.define('Hui.view.oa.Assets', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-assets',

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

    // OA 资产台账（admin/oa/assets，business_system=oa）。Core 管理端只有列表与 save 两个端点，
    // 没有删除、没有单条详情，也没有借出/归还端点（056 那句"用户借还由资产保管员身份校验，不另造后台权限"），
    // 所以这一页是纯台账，借还动作不在这里做。
    // 读取与保存同挂 oa.asset.manage（056:16-19 的 UPDATE + ApiActionSyncService.cs:221 同码分支），页内没有第二个码可门控。
    // 借出期间不能停用或更换保管人（OaAssetAdminService.cs:67-70）是服务端守卫，DTO 不下发借出状态，
    // 所以前端不预判、不假装禁用按钮，只把服务端文案原样回显。
    initComponent: function () {
        var me = this,
            custodianCandidates = [];

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 240,
                emptyText: '编号 / 名称 / 保管人',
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
            fields: ['id', 'assetNo', 'name', 'specification', 'custodianEmployeeId', 'custodianName', 'isOnLoan', 'enabled', 'revision', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/assets'),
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
                emptyText: '填条件后点"查询"加载资产',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '资产编号', dataIndex: 'assetNo', width: 130
            }, {
                text: '名称', dataIndex: 'name', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                // Specification 在 DTO 里是 string?，空串与 null 都不给假值
                text: '规格型号', dataIndex: 'specification', width: 200, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '保管人', dataIndex: 'custodianName', width: 140, renderer: textOrDash
            }, {
                // Core 按 BORROWED 事实下发 isOnLoan；未借出用破折号，不给"正常"这种替代表述
                text: '借出', dataIndex: 'isOnLoan', width: 80, align: 'center', renderer: function (value) {
                    return value ? '<span class="hui-tag hui-tag-warn">借出中</span>' : '—';
                }
            }, {
                text: '状态', dataIndex: 'enabled', width: 80, renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '版本', dataIndex: 'revision', width: 70, align: 'center'
            }, {
                // DTO 只有 CreatedAt，没有 UpdatedAt（OaAssetAdminDto），所以不编造"更新时间"列
                text: '创建时间', dataIndex: 'createdAt', width: 150, renderer: formatTime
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
                    name: 'assetNo', fieldLabel: '资产编号', allowBlank: false, blankText: '请输入资产编号', maxLength: 50,
                    emptyText: '保存后自动转大写'
                }, {
                    name: 'name', fieldLabel: '名称', allowBlank: false, blankText: '请输入资产名称', maxLength: 100
                }, {
                    name: 'specification', fieldLabel: '规格型号', maxLength: 200, allowBlank: true,
                    emptyText: '可留空'
                }, {
                    xtype: 'combobox', name: 'custodianEmployeeId', fieldLabel: '保管人', editable: false,
                    queryMode: 'local', displayField: 'text', valueField: 'value', forceSelection: true,
                    allowBlank: false, blankText: '请选择保管人',
                    store: {fields: ['value', 'text'], data: custodianCandidates}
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
                title: isEdit ? '编辑资产 · ' + Ext.String.htmlEncode(record.get('assetNo')) : '新增资产',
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
                        // 版本随列表下发，保存时原样带回：Core 先比对 Revision，条件更新不符也是同一句文案
                        values.expectedRevision = isEdit ? record.get('revision') : 0;
                        button.setDisabled(true).setText('保存中...');
                        Hui.util.Api.request({url: 'admin/oa/assets/save', method: 'POST', data: values})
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
                    assetNo: record.get('assetNo'), name: record.get('name'),
                    specification: record.get('specification') || '',
                    custodianEmployeeId: record.get('custodianEmployeeId'), enabled: record.get('enabled')
                });
                // Core 的 SaveAsync 在借出期间拒绝停用与更换保管人（"资产借出期间不能停用或更换保管人"），
                // 这里先锁住这两项，别让人改完才吃一次拒绝；编号、名称与规格照常可编辑。
                if (record.get('isOnLoan')) {
                    var custodianField = form.down('[name=custodianEmployeeId]'),
                        enabledField = form.down('[name=enabled]');
                    custodianField.setReadOnly(true);
                    custodianField.setFieldLabel('保管人（借出期间不可更换）');
                    enabledField.setReadOnly(true);
                    enabledField.setFieldLabel('状态（借出期间不可停用）');
                }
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

        // 保管人存的是 SEmployee.Id，候选必须按当前组织在职员工取：
        // Core 的 SaveAsync 用 x.OrgId == orgId && x.State == 1 判定，别的组织或离职的人只会换回一句拒绝
        function loadCustodians() {
            return Hui.util.Api.request({
                url: 'admin/system/employees?orgId=' + encodeURIComponent(Hui.util.Session.getOrgId()) +
                    '&state=1&pageIndex=1&pageSize=200'
            }).then(function (page) {
                custodianCandidates = [];
                Ext.each((page && page.items) || [], function (emp) {
                    custodianCandidates.push({value: emp.id, text: emp.name + '（' + emp.employeeNo + '）'});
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
                    text: '新增资产',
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

        me.on('afterrender', loadCustodians, me, {single: true});

        me.callParent(arguments);
    }
});
