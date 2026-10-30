Ext.define('Hui.view.oa.Certificates', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-certificates',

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

    // OA 证照台账（admin/oa/certificates，business_system=oa）。与资产同形态：
    // Core 管理端只给列表与 save，没有删除、没有详情，也没有借还端点（053 那句"用户借还由证照保管员身份校验"）。
    // 读取与保存同挂 oa.certificate.manage（053:16-19 + ApiActionSyncService.cs:220）。
    // ExpiresOn 是 DateTime?：没有到期就是 null，页面只显示日期本身，不替服务端判"是否过期"——
    // Core 既没有到期状态字段也没有提醒端点，前端算出来的颜色会被当成业务口径。
    initComponent: function () {
        var me = this,
            keeperCandidates = [];

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        function formatDate(value) {
            return value ? String(value).slice(0, 10) : '—';
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 240,
                emptyText: '编码 / 名称 / 保管人',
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
            fields: ['id', 'code', 'name', 'keeperEmployeeId', 'keeperName', 'isOnLoan', 'expiresOn', 'enabled', 'revision', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/certificates'),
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
                emptyText: '填条件后点"查询"加载证照',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '证照编码', dataIndex: 'code', width: 130
            }, {
                text: '名称', dataIndex: 'name', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '保管人', dataIndex: 'keeperName', width: 140, renderer: textOrDash
            }, {
                // Core 按 BORROWED 事实下发 isOnLoan；未借出用破折号，不给"正常"这种替代表述
                text: '借出', dataIndex: 'isOnLoan', width: 80, align: 'center', renderer: function (value) {
                    return value ? '<span class="hui-tag hui-tag-warn">借出中</span>' : '—';
                }
            }, {
                text: '到期日', dataIndex: 'expiresOn', width: 110, renderer: formatDate
            }, {
                text: '状态', dataIndex: 'enabled', width: 80, renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '版本', dataIndex: 'revision', width: 70, align: 'center'
            }, {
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
                    name: 'code', fieldLabel: '证照编码', allowBlank: false, blankText: '请输入证照编码', maxLength: 50,
                    emptyText: '保存后自动转大写'
                }, {
                    name: 'name', fieldLabel: '名称', allowBlank: false, blankText: '请输入证照名称', maxLength: 150
                }, {
                    // submitFormat 让表单值直接是 YYYY-MM-DD，服务端 DateTime? 才绑得上（沿用 ERP 各页的写法）
                    xtype: 'datefield', name: 'expiresOn', fieldLabel: '到期日', format: 'Y-m-d', submitFormat: 'Y-m-d',
                    allowBlank: true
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
                title: isEdit ? '编辑证照 · ' + Ext.String.htmlEncode(record.get('code')) : '新增证照',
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
                        values.expectedRevision = isEdit ? record.get('revision') : 0;
                        button.setDisabled(true).setText('保存中...');
                        Hui.util.Api.request({url: 'admin/oa/certificates/save', method: 'POST', data: values})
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
                    expiresOn: record.get('expiresOn') ? new Date(record.get('expiresOn')) : null,
                    keeperEmployeeId: record.get('keeperEmployeeId'), enabled: record.get('enabled')
                });
                // Core 的 SaveAsync 在借出期间拒绝停用与更换保管人（"证照借出期间不能停用或更换保管人"），
                // 这里先锁住这两项，别让人改完才吃一次拒绝；编码、名称与有效期照常可编辑。
                if (record.get('isOnLoan')) {
                    var keeperField = form.down('[name=keeperEmployeeId]'),
                        enabledField = form.down('[name=enabled]');
                    keeperField.setReadOnly(true);
                    keeperField.setFieldLabel('保管人（借出期间不可更换）');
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

        // 保管人存的是 SEmployee.Id，候选按当前组织在职员工取（服务端判据 x.OrgId == orgId && x.State == 1）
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
                    text: '新增证照',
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
