Ext.define('Hui.view.oa.Vehicles', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-vehicles',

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

    // OA 车辆台账（admin/oa/vehicles，business_system=oa）。Core 只有列表与 save 两个端点，
    // 没有删除、也没有单条详情，所以页面上不出这两个入口。
    // 车牌号在组织内唯一，保存时 Trim+ToUpperInvariant，名称 Trim（OaVehicleAdminService.cs:40-41）；
    // 核载人数是 [Range(1,100)]，越界在 MVC 400 收口。
    // 读取与保存同挂 oa.vehicle.manage（Core/sql/seed/058_oa_vehicle_permissions.sql 按 url 前缀归组），
    // 页面级没有第二个码可门控，所以新增/编辑按钮不按权限隐藏。
    // "存在未结束派车不能停用或改核载人数"是服务端规则（同文件 63-66 查 HELD booking），只在保存失败时以 toast 呈现。
    initComponent: function () {
        var me = this;

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '车牌号 / 名称',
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
            // OaVehicleAdminDto 没有 UpdatedAt，列表只有 CreatedAt，所以不出"更新时间"列
            fields: ['id', 'plateNo', 'name', 'capacity', 'enabled', 'revision', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/vehicles'),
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
                emptyText: '填条件后点"查询"加载车辆',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '车牌号', dataIndex: 'plateNo', width: 130
            }, {
                text: '名称', dataIndex: 'name', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '核载人数', dataIndex: 'capacity', width: 90, align: 'center'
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
                    name: 'plateNo', fieldLabel: '车牌号', allowBlank: false, blankText: '请输入车牌号', maxLength: 30,
                    emptyText: '保存后自动转大写'
                }, {
                    name: 'name', fieldLabel: '名称', allowBlank: false, blankText: '请输入车辆名称', maxLength: 100
                }, {
                    xtype: 'numberfield', name: 'capacity', fieldLabel: '核载人数', allowBlank: false,
                    blankText: '请输入核载人数', minValue: 1, maxValue: 100, decimalPrecision: 0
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
                title: isEdit ? '编辑车辆 · ' + Ext.String.htmlEncode(record.get('plateNo')) : '新增车辆',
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
                        Hui.util.Api.request({url: 'admin/oa/vehicles/save', method: 'POST', data: values})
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
                    plateNo: record.get('plateNo'), name: record.get('name'),
                    capacity: record.get('capacity'), enabled: record.get('enabled')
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
                    text: '新增车辆',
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

        me.callParent(arguments);
    }
});
