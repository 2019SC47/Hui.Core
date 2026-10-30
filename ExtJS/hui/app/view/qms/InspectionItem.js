/**
 * QMS 检验项目维护：服务端分页列表 + 新建/编辑弹窗。
 * 契约 Core InspectionAdminController（api/v1/admin/qms，统一权限 qms.inspection.manage，组织取 Token 声明）：
 * 项目编码在同组织唯一，measurementType 只能是 qualitative/quantitative，定量项目必须填单位；
 * 编辑必须携带 expectedRevision 条件更新，因此保存前用列表行的 revision 作为版本依据，冲突时由服务端原文拒绝。
 * 本片没有删除端点，停用沿用 enabled 字段，所以操作列只给"编辑"，不臆造 DELETE 与状态流转。
 */
Ext.define('Hui.view.qms.InspectionItem', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.qms-inspection-item',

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

    initComponent: function () {
        var me = this,
            TYPE_TEXT = {qualitative: '定性', quantitative: '定量'},
            actingId = null;

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(value) : '—';
        }

        function typeRenderer(value) {
            return '<span class="hui-tag' + (value === 'quantitative' ? ' hui-tag-warn' : '') + '">' +
                Ext.String.htmlEncode(TYPE_TEXT[value] || value || '—') + '</span>';
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '项目编码 / 名称',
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
                keyword: (S_Keyword.getValue() || '').trim(),
                enabled: S_Enabled.getValue() || ''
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
            pageSize: 20,
            fields: ['id', 'code', 'name', 'measurementType', 'unit', 'enabled', 'revision'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/qms/inspection-items'),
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
                    var search = GetSearch();

                    // enabled 是服务端可空 bool，未选"全部"时才发参数，避免空串落到模型绑定
                    delete store.proxy.extraParams.enabled;
                    if (search.enabled !== '') {
                        store.proxy.extraParams.enabled = search.enabled;
                    }
                    store.proxy.extraParams.keyword = search.keyword;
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
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填条件后点"查询"加载检验项目',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '项目编码', dataIndex: 'code', width: 160
            }, {
                text: '项目名称', dataIndex: 'name', flex: 1, renderer: Hui.util.GridCrud.qtip
            }, {
                text: '检验类型', dataIndex: 'measurementType', width: 90, align: 'center', renderer: typeRenderer
            }, {
                text: '单位', dataIndex: 'unit', width: 80, renderer: textOrDash
            }, {
                text: '状态', dataIndex: 'enabled', width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '版本', dataIndex: 'revision', width: 60, align: 'center'
            }, {
                text: '操作', width: 80, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a>';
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
            S_Keyword.reset();
            S_Enabled.reset();
            Search();
        }

        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {xtype: 'textfield', anchor: '100%', labelWidth: 88, msgTarget: 'under'},
                items: [{
                    name: 'code',
                    fieldLabel: '项目编码',
                    allowBlank: false,
                    maxLength: 50,
                    blankText: '请填写项目编码'
                }, {
                    name: 'name',
                    fieldLabel: '项目名称',
                    allowBlank: false,
                    maxLength: 200,
                    blankText: '请填写项目名称'
                }, {
                    xtype: 'combobox',
                    name: 'measurementType',
                    fieldLabel: '检验类型',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    allowBlank: false,
                    store: {
                        fields: ['value', 'text'],
                        data: [
                            {value: 'qualitative', text: '定性（合格/不合格）'},
                            {value: 'quantitative', text: '定量（含数值与单位）'}
                        ]
                    },
                    value: 'qualitative'
                }, {
                    name: 'unit',
                    fieldLabel: '单位',
                    maxLength: 30,
                    emptyText: '仅定量项目必填，如 mm / kg'
                }, {
                    xtype: 'combobox',
                    name: 'enabled',
                    fieldLabel: '状态',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: true, text: '启用'}, {value: false, text: '停用'}]
                    },
                    value: true
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm()),
                typeField = form.down('[name=measurementType]'),
                unitField = form.down('[name=unit]'),
                win;

            // 服务端规则是"定量必须填单位"，前端先挡一次，避免白跑一次 400
            unitField.validator = function () {
                var type = typeField.getValue(),
                    unit = (unitField.getValue() || '').trim();

                return type === 'quantitative' && !unit ? '定量项目必须填写单位' : '';
            };
            typeField.on('change', function () {
                unitField.validate();
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑检验项目 · ' + record.get('code') : '新增检验项目',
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
                    code: record.get('code'),
                    name: record.get('name'),
                    measurementType: record.get('measurementType'),
                    unit: record.get('unit') || '',
                    enabled: record.get('enabled')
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
            if (actingId) {
                // 同一弹窗的保存按钮已禁用，这里再挡一次回车/重复提交
                return;
            }
            actingId = record ? record.get('id') : 'new';
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/qms/inspection-items/save',
                method: 'POST',
                data: {
                    id: record ? record.get('id') : null,
                    // 编辑必须带详情版本号，服务端按它做条件更新；新增不带
                    expectedRevision: record ? record.get('revision') : null,
                    code: (values.code || '').trim(),
                    name: (values.name || '').trim(),
                    measurementType: values.measurementType,
                    unit: values.measurementType === 'quantitative' ? (values.unit || '').trim() : null,
                    enabled: values.enabled
                }
            }).then(function () {
                Ext.toast('保存成功');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            }).finally(function () {
                actingId = null;
            });
        }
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
                text: '新增项目',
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
            items: [S_Keyword, S_Enabled, searchBtn, resetBtn]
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

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            }
        });
        m_grid.on('rowdblclick', function (grid, record) {
            openEditor(record);
        });

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!m_store.getCount()) {
                Search();
            }
        });
    }
});
