Ext.define('Hui.view.oa.Supplies', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-supplies',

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

    // OA 办公用品台账（admin/oa/supplies，business_system=oa）。Core 有列表、save、补库存三个端点，
    // 没有删除、也没有单条详情，所以页面上不出删除入口，详情靠列表行自身呈现。
    // 编码组织内唯一，保存时 Trim+ToUpperInvariant，名称与单位 Trim（OaSupplyAdminService.cs:40-42）；
    // Code/Name/Unit 是 [Required, StringLength]，越界或缺失在 MVC 400 固定文案收口。
    // 权限分两档：列表与 save 落 oa.supply.manage，补库存落 oa.supply.stock-in
    // （Core/sql/seed/050_oa_supply_permissions.sql 按 url 前缀与 POST 路径归组）。
    // 定时库存流水（supply-flows）同挂 oa.supply.manage，按 supplyId 过滤，这里做成行内"流水"窗。
    initComponent: function () {
        var me = this;

        function formatTime(value) {
            return value ? value.replace('T', ' ').slice(0, 16) : '—';
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        function formatQty(value) {
            return value === null || value === undefined ? '—' : Ext.util.Format.number(value, '0.####');
        }

        function can(code) {
            return !!(window.AppPermissions && window.AppPermissions.can(code));
        }

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        function directionText(value) {
            return value === 'IN' ? '入库' : value === 'OUT' ? '发放' : value;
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
            // OaSupplyAdminDto 带 updatedAt（与车辆 DTO 不同），所以台账出"更新时间"列
            fields: ['id', 'code', 'name', 'unit', 'balanceQty', 'enabled', 'revision', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/supplies'),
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

        // 补库存要 oa.supply.stock-in，且停用用品服务端必拒（"已停用办公用品不能补库存。"），
        // 按"服务端会拒的不摆出来"过滤；编辑与流水都只受 manage（页面本身即 manage 进入）约束
        function actionLinks(value, metaData, record) {
            var parts = [
                '<a class="hui-link" data-act="edit">编辑</a>',
                '<a class="hui-link" data-act="flows">流水</a>'
            ];

            if (!record.get('enabled')) {
                parts.push('<span class="hui-cell-sub">已停用</span>');
            } else if (can('oa.supply.stock-in')) {
                parts.push('<a class="hui-link" data-act="receive">补库存</a>');
            } else {
                parts.push('<span class="hui-cell-sub">无补库存权限</span>');
            }
            return parts.join('<span class="hui-col-sep">|</span>');
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载办公用品',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '编码', dataIndex: 'code', width: 130
            }, {
                text: '名称', dataIndex: 'name', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '单位', dataIndex: 'unit', width: 80, renderer: textOrDash
            }, {
                text: '库存余额', dataIndex: 'balanceQty', width: 100, align: 'right', renderer: formatQty
            }, {
                text: '状态', dataIndex: 'enabled', width: 80, renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '版本', dataIndex: 'revision', width: 70, align: 'center'
            }, {
                text: '更新时间', dataIndex: 'updatedAt', width: 150, renderer: formatTime
            }, {
                text: '操作', width: 190, menuDisabled: true, renderer: actionLinks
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
                    name: 'code', fieldLabel: '编码', allowBlank: false, blankText: '请输入办公用品编码', maxLength: 50,
                    emptyText: '保存后自动转大写'
                }, {
                    name: 'name', fieldLabel: '名称', allowBlank: false, blankText: '请输入办公用品名称', maxLength: 150
                }, {
                    name: 'unit', fieldLabel: '单位', allowBlank: false, blankText: '请输入计量单位', maxLength: 20,
                    emptyText: '如：包 / 支 / 盒'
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
                title: isEdit ? '编辑办公用品 · ' + Ext.String.htmlEncode(record.get('code')) : '新增办公用品',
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
                        // 版本随列表下发原样带回：Core 把它写进条件更新的 WHERE，不符就是那句版本已变化
                        values.expectedRevision = isEdit ? record.get('revision') : 0;
                        button.setDisabled(true).setText('保存中...');
                        Hui.util.Api.request({url: 'admin/oa/supplies/save', method: 'POST', data: values})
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
                    unit: record.get('unit'), enabled: record.get('enabled')
                });
            }
            win.show();
        }
        //#endregion

        //#region 补库存窗口
        function openReceiver(record) {
            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 82, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield', fieldLabel: '编码', value: Ext.String.htmlEncode(record.get('code')), width: 360
                    }, {
                        xtype: 'displayfield', fieldLabel: '名称', value: Ext.String.htmlEncode(record.get('name')), width: 360
                    }, {
                        xtype: 'displayfield', fieldLabel: '当前库存', value: formatQty(record.get('balanceQty'))
                    }, {
                        xtype: 'numberfield', name: 'quantity', fieldLabel: '入库数量', allowBlank: false,
                        blankText: '请输入入库数量', minValue: 0.0001, maxValue: 99999999999999.9999,
                        decimalPrecision: 4, emptyText: '必须大于零'
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '补库存 · ' + Ext.String.htmlEncode(record.get('code')),
                width: 440,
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
                    text: '确认入库',
                    handler: function (button) {
                        var basic = form.getForm();
                        if (!basic.isValid()) {
                            return;
                        }
                        button.setDisabled(true).setText('入库中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/supplies/' + record.get('id') + '/receive',
                            method: 'POST',
                            data: Ext.apply({commandId: newGuid(), expectedRevision: record.get('revision')}, basic.getValues())
                        }).then(function () {
                            Ext.toast('入库成功');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确认入库');
                            Ext.toast((error && error.title) || '入库失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }
        //#endregion

        //#region 库存流水窗口
        function openFlows(record) {
            var flowStore = Ext.create('Ext.data.JsonStore', {
                    pageSize: 200,
                    fields: ['id', 'supplyId', 'requestItemId', 'direction', 'quantity', 'balanceAfter', 'occurredAt'],
                    proxy: {
                        type: 'ajax',
                        url: Hui.util.Api.absUrl('admin/oa/supply-flows'),
                        pageParam: 'pageIndex',
                        startParam: null,
                        limitParam: 'pageSize',
                        sortParam: null,
                        directionParam: null,
                        groupParam: null,
                        noCache: true,
                        reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
                    }
                }),
                flowGrid = Ext.create('Ext.grid.Panel', {
                    cls: 'hui-erp-grid',
                    border: false,
                    sortableColumns: false,
                    store: flowStore,
                    viewConfig: {deferEmptyText: false, emptyText: '该用品还没有库存流水', stripeRows: true},
                    columns: [{
                        text: '流向', dataIndex: 'direction', width: 80, renderer: function (value) {
                            return '<span class="hui-tag ' + (value === 'IN' ? 'hui-tag-ok">入库' : 'hui-tag-warn">发放') + '</span>';
                        }
                    }, {
                        text: '数量', dataIndex: 'quantity', width: 100, align: 'right', renderer: formatQty
                    }, {
                        text: '结存', dataIndex: 'balanceAfter', flex: 1, align: 'right', renderer: formatQty
                    }, {
                        text: '发生时间', dataIndex: 'occurredAt', width: 150, renderer: formatTime
                    }],
                    bbar: {xtype: 'hui-paging'}
                }),
                win = Ext.create('Ext.window.Window', {
                    title: '库存流水 · ' + Ext.String.htmlEncode(record.get('code') + ' ' + record.get('name')),
                    width: 620,
                    height: 460,
                    modal: true,
                    constrain: true,
                    layout: 'fit',
                    items: [flowGrid],
                    buttons: [{
                        text: '关闭',
                        handler: function () {
                            win.close();
                        }
                    }]
                });

            // Core 的 GetFlows 按 OccurredAt 倒序，分页参数照列表端点同一口径
            flowStore.load({params: {supplyId: record.get('id')}});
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
            var target = event.getTarget('[data-act]', 10),
                act;

            if (!target) {
                return;
            }
            act = target.getAttribute('data-act');
            if (act === 'edit') {
                openEditor(record);
            } else if (act === 'receive') {
                openReceiver(record);
            } else if (act === 'flows') {
                openFlows(record);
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
                    text: '新增办公用品',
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
