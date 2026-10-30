Ext.define('Hui.view.oa.Rooms', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-rooms',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // OA 会议室维护（admin/oa/meeting-rooms，business_system=oa）。list 全量非分页（Core 返回 List），save + delete。
    // name/location [Required]→缺失400、capacity [Range(1,10000)]→越界400；删除有未结束会议→403。无独立启停端点，enabled 随 save。
    initComponent: function () {
        var me = this,
            deletingId = null;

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
                        LoadRooms();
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

        //#region 表格
        var m_store = Ext.create('Ext.data.JsonStore', {
            fields: ['id', 'name', 'location', 'capacity', 'equipment', 'description', 'enabled', 'sort'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/meeting-rooms'),
                noCache: true,
                reader: {type: 'json', rootProperty: 'data'}
            },
            listeners: {
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation));
                }
            }
        });

        // 全量列表靠手动 load，连续刷新时晚到的旧响应不能覆盖新结果
        Hui.util.GridCrud.guardLoad(m_store);

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '点"刷新列表"加载会议室',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '名称', dataIndex: 'name', width: 160,
                renderer: Hui.util.GridCrud.qtipOf(function (v) { return Ext.String.htmlEncode(v); })
            }, {
                text: '位置', dataIndex: 'location', width: 160,
                renderer: function (v) { return Ext.String.htmlEncode(v); }
            }, {
                text: '容量', dataIndex: 'capacity', width: 70, align: 'center'
            }, {
                text: '设备', dataIndex: 'equipment', flex: 1,
                renderer: function (v) { return v ? Ext.String.htmlEncode(v) : '—'; }
            }, {
                text: '状态', dataIndex: 'enabled', width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '排序', dataIndex: 'sort', width: 70, align: 'center'
            }, {
                text: '操作', width: 110, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }]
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
                    labelWidth: 72,
                    msgTarget: 'under'
                },
                items: [{
                    name: 'name', fieldLabel: '名称', allowBlank: false, blankText: '请输入名称', maxLength: 100
                }, {
                    name: 'location', fieldLabel: '位置', allowBlank: false, blankText: '请输入位置', maxLength: 200
                }, {
                    xtype: 'numberfield', name: 'capacity', fieldLabel: '容量', minValue: 1, maxValue: 10000,
                    allowBlank: false, blankText: '容量需在 1-10000', value: 1
                }, {
                    name: 'equipment', fieldLabel: '设备', maxLength: 1000
                }, {
                    xtype: 'textareafield', name: 'description', fieldLabel: '备注', height: 60
                }, {
                    xtype: 'combobox', name: 'enabled', fieldLabel: '状态', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value',
                    store: {fields: ['value', 'text'], data: [{value: true, text: '启用'}, {value: false, text: '停用'}]},
                    value: true
                }, {
                    xtype: 'numberfield', name: 'sort', fieldLabel: '排序', value: 0, allowDecimals: false
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑会议室 · ' + Ext.String.htmlEncode(record.get('name')) : '新增会议室',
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
                        button.setDisabled(true).setText('保存中...');
                        Hui.util.Api.request({url: 'admin/oa/meeting-rooms/save', method: 'POST', data: values})
                            .then(function () {
                                Ext.toast('保存成功');
                                win.close();
                                LoadRooms();
                            })
                            .catch(function (error) {
                                button.setDisabled(false).setText('保存');
                                Ext.toast(error.title || '保存失败 (' + error.status + ')');
                            });
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    name: record.get('name'), location: record.get('location'), capacity: record.get('capacity'),
                    equipment: record.get('equipment'), description: record.get('description'),
                    enabled: record.get('enabled'), sort: record.get('sort')
                });
            }
            win.show();
        }

        function Remove(record) {
            Ext.Msg.confirm('删除会议室',
                '确定删除「' + Ext.String.htmlEncode(record.get('name')) + '」？有未结束会议时不允许删除。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    if (deletingId === record.get('id')) {
                        return;
                    }
                    deletingId = record.get('id');
                    Hui.util.Api.request({url: 'admin/oa/meeting-rooms/' + record.get('id'), method: 'DELETE'})
                        .then(function () {
                            Ext.toast('已删除');
                            LoadRooms();
                        })
                        .catch(function (error) {
                            Ext.toast(error.title || '删除失败 (' + error.status + ')');
                        })
                        .finally(function () {
                            deletingId = null;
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
            } else if (target.getAttribute('data-act') === 'delete') {
                Remove(record);
            }
        });
        //#endregion

        //#region 方法
        function LoadRooms() {
            m_store.load();
        }
        //#endregion

        //#region 工具条与主面板
        me.items = [loadErrorCmp, {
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
                    text: '新增会议室',
                    iconCls: 'x-fa fa-plus',
                    ui: 'default-toolbar',
                    handler: function () {
                        openEditor(null);
                    }
                }, '->', {
                    text: '刷新列表',
                    iconCls: 'x-fa fa-rotate',
                    ui: 'default-toolbar',
                    handler: LoadRooms
                }]
            }],
            items: [m_grid]
        }];

        // 会议室是量小的引用数据、无查询条件，进页面直接加载全量
        me.on('afterrender', LoadRooms, {single: true});

        me.callParent(arguments);
    }
});
