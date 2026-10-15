Ext.define('Hui.view.demo.Grid', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.demo-grid',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.PagingBar',
        'Ext.grid.column.RowNumberer',
        'Ext.selection.CheckboxModel',
        'Ext.form.field.Date',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 演示页即样板页：查询卡 + 表格卡 + 分页栏，写法对齐 ERP_A MW 系列 query.js
    initComponent: function () {
        var me = this,
            categories = ['岸桥', '场桥', '正面吊', '集卡', '皮带机'],
            statuses = ['运行', '维修', '停用'],
            rows = [],
            i;

        //#region 数据
        for (i = 1; i <= 23; i++) {
            rows.push({
                code: 'EQ' + Ext.String.leftPad(String(i), 4, '0'),
                name: categories[i % 5] + '-' + Ext.String.leftPad(String(i), 2, '0') + '号机',
                category: categories[i % 5],
                qty: (i * 37) % 96 + 2,
                status: i % 4 === 0 ? '停用' : (i % 3 === 0 ? '维修' : '运行'),
                updated: Ext.Date.add(new Date(2026, 8, 25), Ext.Date.DAY, -i).toISOString()
            });
        }

        var m_store = Ext.create('Ext.data.JsonStore', {
            fields: ['code', 'name', 'category', 'qty', 'status', 'updated'],
            pageSize: 100,
            sorters: [{ property: 'code', direction: 'ASC' }],
            data: rows,
            proxy: {
                type: 'memory',
                // Ext 7 本地数据需交给 Memory proxy 并按 start/limit 切片，才能实现本地分页
                enablePaging: true
            }
        });
        //#endregion

        //#region 查询控件
        var S_Keyword = Ext.create('Ext.form.field.Text', {
                width: 210,
                emptyText: '设备编号 / 设备名称',
                selectOnFocus: true
            }),
            S_Category = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'text',
                store: {fields: ['text'], data: Ext.Array.map(categories, function (c) { return [c]; })}
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 100,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'text',
                store: {fields: ['text'], data: Ext.Array.map(statuses, function (s) { return [s]; })}
            }),
            S_DateFrom = Ext.create('Ext.form.field.Date', {width: 128, format: 'Y-m-d', emptyText: '开始日期'}),
            S_DateTo = Ext.create('Ext.form.field.Date', {width: 128, format: 'Y-m-d', emptyText: '结束日期'});

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                category: S_Category.getValue(),
                status: S_Status.getValue(),
                from: S_DateFrom.getValue(),
                to: S_DateTo.getValue()
            };
        }

        function applySearch() {
            var cond = GetSearch();

            m_store.clearFilter();
            m_store.filterBy(function (record) {
                var updated = new Date(record.get('updated'));

                if (cond.keyword && record.get('code').indexOf(cond.keyword) < 0 &&
                        record.get('name').indexOf(cond.keyword) < 0) {
                    return false;
                }
                if (cond.category && record.get('category') !== cond.category) {
                    return false;
                }
                if (cond.status && record.get('status') !== cond.status) {
                    return false;
                }
                if (cond.from && updated < Ext.Date.clearTime(cond.from)) {
                    return false;
                }
                if (cond.to && updated > Ext.Date.add(Ext.Date.clearTime(cond.to), Ext.Date.DAY, 1)) {
                    return false;
                }
                return true;
            });
            m_store.loadPage(1);
        }

        function resetSearch() {
            S_Keyword.reset();
            S_Category.reset();
            S_Status.reset();
            S_DateFrom.reset();
            S_DateTo.reset();
            applySearch();
        }

        var searchBtn = Ext.create('Ext.button.Button', {
                text: '查询',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: applySearch
            }),
            resetBtn = Ext.create('Ext.button.Button', {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: resetSearch
            });

        var queryBar = Ext.create('Ext.toolbar.Toolbar', {
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, {
                xtype: 'component',
                cls: 'hui-query-label',
                html: '类别'
            }, S_Category, {
                xtype: 'component',
                cls: 'hui-query-label',
                html: '状态'
            }, S_Status, {
                xtype: 'component',
                cls: 'hui-query-label',
                html: '更新日期'
            }, S_DateFrom, {
                xtype: 'component',
                cls: 'hui-query-sep',
                html: '-'
            }, S_DateTo, searchBtn, resetBtn]
        });
        //#endregion

        //#region 主表
        var m_columns = [
            { xtype: 'rownumberer', width: 46 },
            { text: '设备编号', dataIndex: 'code', width: 120 },
            { text: '设备名称', dataIndex: 'name', renderer: Hui.util.GridCrud.qtip, flex: 1, minWidth: 160 },
            { text: '类别', dataIndex: 'category', width: 100 },
            { text: '点检项', dataIndex: 'qty', width: 90, align: 'right' },
            {
                text: '状态', dataIndex: 'status', width: 100,
                renderer: function (value) {
                    var cls = value === '运行' ? 'hui-tag-ok' : (value === '维修' ? 'hui-tag-warn' : 'hui-tag-off');
                    return '<span class="hui-tag ' + cls + '">' + value + '</span>';
                }
            },
            {
                text: '更新日期', dataIndex: 'updated', width: 120,
                renderer: function (value) { return Ext.Date.format(new Date(value), 'Y-m-d'); }
            }, {
                text: '操作', width: 110, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="view">查看</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="edit">编辑</a>';
                }
            }
        ];

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            selModel: {
                type: 'checkboxmodel',
                showHeaderCheckbox: true
            },
            store: m_store,
            columns: m_columns,
            viewConfig: {
                stripeRows: true,
                enableTextSelection: true
            },
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 各种方法
        function selectedRecord() {
            var records = m_grid.getSelection();

            if (records.length !== 1) {
                Ext.toast('请选择一条数据!');
                return null;
            }
            return records[0];
        }

        function syncButtons() {
            var count = m_grid.getSelection().length;

            editBtn.setDisabled(count !== 1);
            deleteBtn.setDisabled(count !== 1);
        }

        function buildForm(readonly) {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 72,
                    msgTarget: 'under',
                    disabled: !!readonly
                },
                items: [{
                    name: 'code',
                    fieldLabel: '设备编号',
                    allowBlank: false,
                    blankText: '请输入设备编号'
                }, {
                    name: 'name',
                    fieldLabel: '设备名称',
                    allowBlank: false,
                    blankText: '请输入设备名称'
                }, {
                    xtype: 'combobox',
                    name: 'category',
                    fieldLabel: '类别',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'text',
                    store: {fields: ['text'], data: Ext.Array.map(categories, function (c) { return [c]; })}
                }, {
                    xtype: 'numberfield',
                    name: 'qty',
                    fieldLabel: '点检项',
                    minValue: 0,
                    allowDecimals: false
                }, {
                    xtype: 'combobox',
                    name: 'status',
                    fieldLabel: '状态',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'text',
                    store: {fields: ['text'], data: Ext.Array.map(statuses, function (s) { return [s]; })}
                }, {
                    xtype: 'datefield',
                    name: 'updated',
                    fieldLabel: '更新日期',
                    format: 'Y-m-d'
                }]
            };
        }

        function showWin(record, readonly) {
            var isNew = !record,
                form = Ext.create(buildForm(readonly)),
                win;

            win = Ext.create('Ext.window.Window', {
                title: readonly ? '查看设备' : (isNew ? '新增设备' : '编辑设备 · ' + record.get('code')),
                width: 460,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: readonly ? [{
                    text: '关闭',
                    handler: function () {
                        win.close();
                    }
                }] : [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存',
                    handler: function () {
                        var values = form.getForm().getValues(),
                            updated = form.down('[name=updated]').getValue();

                        if (!form.getForm().isValid()) {
                            return;
                        }
                        // getValues() 对 datefield 返回的是格式化字符串，存 ISO 必须取字段本身的 Date
                        values.updated = (updated || new Date()).toISOString();
                        if (isNew) {
                            m_store.add(values);
                        } else {
                            record.set(values);
                        }
                        m_store.sort();
                        Ext.toast('保存成功');
                        win.close();
                    }
                }]
            });

            if (record) {
                form.getForm().setValues({
                    code: record.get('code'),
                    name: record.get('name'),
                    category: record.get('category'),
                    qty: record.get('qty'),
                    status: record.get('status'),
                    updated: new Date(record.get('updated'))
                });
            } else {
                form.getForm().setValues({qty: 0, status: '运行', updated: new Date()});
            }
            win.show();
        }

        function AddGrid() {
            showWin(null, false);
        }

        function EditGrid() {
            var record = selectedRecord();

            if (record) {
                showWin(record, false);
            }
        }

        function DeleteGrid() {
            var records = m_grid.getSelection();

            if (!records.length) {
                Ext.toast('请先选择要删除的数据!');
                return;
            }
            Ext.Msg.confirm('删除设备',
                '确定删除选中的 ' + records.length + ' 台设备？演示数据刷新后重置。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    m_store.remove(records);
                    Ext.toast('已删除');
                });
        }
        // 操作列是文字链接，按 data-act 分派（actioncolumn 在本版本不渲染纯文字项）
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            showWin(record, target.getAttribute('data-act') === 'view');
        });
        //#endregion

        //#region 工具条与主面板
        var addBtn = Ext.create('Ext.button.Button', {
                text: '新增',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: AddGrid
            }),
            editBtn = Ext.create('Ext.button.Button', {
                text: '编辑',
                iconCls: 'x-fa fa-pen',
                ui: 'default-toolbar',
                disabled: true,
                handler: EditGrid
            }),
            deleteBtn = Ext.create('Ext.button.Button', {
                text: '删除',
                iconCls: 'x-fa fa-trash',
                ui: 'default-toolbar',
                disabled: true,
                handler: DeleteGrid
            });

        m_grid.getSelectionModel().on('selectionchange', syncButtons);

        me.items = [queryBar, {
            xtype: 'panel',
            cls: 'hui-card hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: [addBtn, editBtn, deleteBtn]
            }]
        }];

        me.callParent(arguments);
    }
});
