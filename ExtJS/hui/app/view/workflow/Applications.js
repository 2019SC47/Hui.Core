Ext.define('Hui.view.workflow.Applications', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.workflow-applications',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.util.GridCrud',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 流程应用（V2 WorkflowApplication）维护：写法对齐 erp/master/Supplier（查询卡 + 表格卡、闭包 handler、弹窗编辑）。
    // 字段与 Core 的 WorkflowApplicationDto / SaveWorkflowApplicationInput 逐条对齐。
    // Core 无删除与独立启停端点：启停走 save（enabled 随整行回传）；首次发布后 code/type/bizType 不可改。
    initComponent: function () {
        var me = this,
            TYPE_TEXT = {dynamic: '动态表单', business: '业务绑定'},
            BIZ_SYSTEMS = ['platform', 'community', 'mall', 'oa', 'erp', 'mes', 'school'],
            requiredMark = ' <span class="hui-required">*</span>';

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '编码 / 名称',
                selectOnFocus: true
            }),
            S_Type = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部类型'}, {value: 'dynamic', text: '动态表单'}, {value: 'business', text: '业务绑定'}]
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
                keyword: (S_Keyword.getValue() || '').trim(),
                applicationType: S_Type.getValue() || '',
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
            fields: ['id', 'applicationCode', 'applicationName', 'businessSystemCode', 'category',
                'applicationType', 'bizType', 'description', 'enabled', 'currentVersionId',
                'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/workflow/applications'),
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
                    // 空态分两种：没查过 → 提示下一步；查了没命中 → 说明没找到并给清除条件的出口（UI设计规范 §14）。
                    // 文案必须在请求前就位：load 里再改会撞进 Ext 自己的 refresh 链。
                    // 必须走 grid.setEmptyText()，它负责套 <div class="x-grid-empty">；
                    // 直接赋 view.emptyText 会得到一个没有样式的裸文本节点（实测）。
                    m_grid.setEmptyText('没有找到符合条件的流程应用，可点"重置"清除条件再看');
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
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                emptyText: '填写条件后点"查询"加载数据',
                // Ext 默认 deferEmptyText: true，首屏一次刷新就把空态吞掉，页签里只剩一块白壳；
                // 本页不自动加载数据，空态正是"下一步做什么"的唯一提示，必须首屏就出现。
                deferEmptyText: false,
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '编码',
                dataIndex: 'applicationCode',
                width: 160,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '名称',
                dataIndex: 'applicationName',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '业务系统',
                dataIndex: 'businessSystemCode',
                width: 100
            }, {
                text: '类型',
                dataIndex: 'applicationType',
                width: 90,
                renderer: function (value) {
                    return TYPE_TEXT[value] || Ext.String.htmlEncode(value || '—');
                }
            }, {
                text: '分类',
                dataIndex: 'category',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '业务对象',
                dataIndex: 'bizType',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '操作', width: 108, menuDisabled: true,
                renderer: function (value, meta, record) {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="toggle">' + (record.get('enabled') ? '停用' : '启用') + '</a>';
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
            S_Type.reset();
            S_Enabled.reset();
            Search();
        }

        // 业务对象只在"业务绑定"类型下必填；发布后 编码/类型/业务对象 锁死
        function applyFormState(form, isEdit, published) {
            var typeField = form.down('[name=applicationType]'),
                bizField = form.down('[name=bizType]'),
                codeField = form.down('[name=applicationCode]');

            function syncBiz() {
                var business = typeField.getValue() === 'business';

                // allowBlank 是 Ext.form.field.Text 的类体属性、不在 config 块里，所以没有 setAllowBlank；
                // 同一行的 setFieldLabel/setReadOnly 能用是因为它们在 Labelable/Base 的 config 里
                bizField.allowBlank = !business;
                if (!business) {
                    bizField.clearInvalid();
                }
                bizField.setFieldLabel(business ? '业务对象' + requiredMark : '业务对象');
            }

            typeField.on('select', syncBiz);
            syncBiz();

            if (published) {
                codeField.setReadOnly(true);
                typeField.setReadOnly(true);
                bizField.setReadOnly(true);
            }
        }

        function buildForm(isEdit, published) {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 82,
                    msgTarget: 'under'
                },
                items: [{
                    name: 'applicationCode',
                    fieldLabel: '编码',
                    allowBlank: false,
                    blankText: '请输入应用编码',
                    maxLength: 100
                }, {
                    name: 'applicationName',
                    fieldLabel: '名称',
                    allowBlank: false,
                    blankText: '请输入应用名称',
                    maxLength: 200
                }, {
                    xtype: 'combobox',
                    name: 'businessSystemCode',
                    fieldLabel: '业务系统',
                    editable: true,
                    forceSelection: false,
                    queryMode: 'local',
                    displayField: 'value',
                    valueField: 'value',
                    store: Ext.Array.map(BIZ_SYSTEMS, function (code) {
                        return {value: code};
                    }),
                    allowBlank: false,
                    blankText: '请输入业务系统编码'
                }, {
                    name: 'category',
                    fieldLabel: '分类',
                    allowBlank: false,
                    blankText: '请输入应用分类',
                    maxLength: 100
                }, {
                    xtype: 'combobox',
                    name: 'applicationType',
                    fieldLabel: '类型',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: 'dynamic', text: '动态表单'}, {value: 'business', text: '业务绑定'}]
                    },
                    value: 'dynamic'
                }, {
                    name: 'bizType',
                    fieldLabel: '业务对象',
                    maxLength: 100,
                    blankText: '业务绑定必须填写业务对象',
                    emptyText: '业务绑定时必填，如 erp.purchase.request'
                }, {
                    xtype: 'textareafield',
                    name: 'description',
                    fieldLabel: '说明',
                    height: 56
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
                published = isEdit && !!record.get('currentVersionId'),
                form = Ext.create(buildForm(isEdit, published)),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑流程应用 · ' + record.get('applicationName') : '新增流程应用',
                width: 540,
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
                    applicationCode: record.get('applicationCode'),
                    applicationName: record.get('applicationName'),
                    businessSystemCode: record.get('businessSystemCode'),
                    category: record.get('category'),
                    applicationType: record.get('applicationType'),
                    bizType: record.get('bizType'),
                    description: record.get('description'),
                    enabled: record.get('enabled')
                });
            }
            win.on('afterrender', function () {
                applyFormState(form, isEdit, published);
            }, {single: true});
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
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/workflow/applications/save',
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

        // 启停走 save：把整行原样回传只翻 enabled；Core 无独立 enable/disable 端点
        function ToggleEnabled(record) {
            var next = record.get('enabled') ? false : true;

            record.set('enabled', next);
            Hui.util.Api.request({
                url: 'admin/workflow/applications/save',
                method: 'POST',
                data: {
                    id: record.get('id'),
                    applicationCode: record.get('applicationCode'),
                    applicationName: record.get('applicationName'),
                    businessSystemCode: record.get('businessSystemCode'),
                    category: record.get('category'),
                    applicationType: record.get('applicationType'),
                    bizType: record.get('bizType'),
                    description: record.get('description'),
                    enabled: next
                }
            }).then(function () {
                Ext.toast(next ? '已启用' : '已停用');
                ReloadGrid();
            }).catch(function (error) {
                record.set('enabled', !next);
                Ext.toast(error.title || '操作失败 (' + error.status + ')');
            });
        }

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else if (target.getAttribute('data-act') === 'toggle') {
                ToggleEnabled(record);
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
                text: '新增应用',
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
            items: [S_Keyword, S_Type, S_Enabled, searchBtn, resetBtn]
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
                padding: '4 6',
                items: [addBtn]
            }]
        }];

        me.callParent(arguments);
    }
});
