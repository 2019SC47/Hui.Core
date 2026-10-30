Ext.define('Hui.view.workflow.Routes', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.workflow-routes',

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

    // 流程路由（V2 WorkflowRoute）维护：写法对齐 workflow/Applications（查询卡 + 表格卡、闭包 handler、弹窗编辑）。
    // 字段与 Core 的 WorkflowRouteDto / SaveWorkflowRouteInput 逐条对齐。
    // 路由只能指向"已发布且启用"的 business 应用，且 bizType 必须与目标应用一致，故 bizType 由所选应用带出、不可手填。
    initComponent: function () {
        var me = this,
            appList = [],   // 可选目标应用：enabled + business + 已发布
            orgs = [];      // 组织下拉源，''=全局默认

        //#region 查询控件
        var S_BizType = Ext.create('Hui.component.ClearText', {
                width: 200,
                emptyText: '业务类型 bizType',
                selectOnFocus: true
            }),
            S_Org = Ext.create('Ext.form.field.ComboBox', {
                width: 190,
                emptyText: '全部组织',
                editable: false,
                queryMode: 'local',
                displayField: 'name',
                valueField: 'id',
                store: {fields: ['id', 'name']}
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
                bizType: (S_BizType.getValue() || '').trim(),
                organizationId: S_Org.getValue() || '',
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
            fields: ['id', 'bizType', 'organizationId', 'organizationName', 'applicationId',
                'applicationCode', 'applicationName', 'ruleSchema', 'priority', 'enabled',
                'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/workflow/routes'),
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
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '业务类型',
                dataIndex: 'bizType',
                width: 200
            }, {
                text: '适用组织',
                dataIndex: 'organizationName',
                width: 170,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    return record.get('organizationId')
                        ? Ext.String.htmlEncode(value || record.get('organizationId'))
                        : '<span class="hui-tag">全局默认</span>';
                })
            }, {
                text: '目标应用',
                dataIndex: 'applicationName',
                width: 170,
                renderer: Hui.util.GridCrud.qtipOf(function (value, meta, record) {
                    var code = record.get('applicationCode');

                    return Ext.String.htmlEncode(value || '—') + (code ? ' <span class="hui-cell-sub">' + Ext.String.htmlEncode(code) + '</span>' : '');
                })
            }, {
                text: '规则',
                dataIndex: 'ruleSchema',
                width: 120,
                renderer: function (value) {
                    var count = value && typeof value === 'object' ? Object.keys(value).length : 0;

                    return count ? '<span class="hui-tag hui-tag-warn">条件规则</span>' : '<span class="hui-tag hui-tag-ok">默认路由</span>';
                }
            }, {
                text: '优先级',
                dataIndex: 'priority',
                width: 80,
                align: 'center'
            }, {
                text: '状态',
                dataIndex: 'enabled',
                width: 80,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '操作', width: 130, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 下拉数据源
        // 目标应用只列"已发布且启用"的 business 应用（Core 的 save 校验就是这条口径）
        function loadApps() {
            return Hui.util.Api.request({
                url: 'admin/workflow/applications?applicationType=business&enabled=true&pageSize=200',
                method: 'GET'
            }).then(function (page) {
                appList = Ext.Array.filter((page && page.items) || [], function (app) {
                    return !!app.currentVersionId;
                });
            });
        }

        function loadOrgs() {
            return Hui.util.Api.request({
                url: 'admin/system/orgs',
                method: 'GET'
            }).then(function (list) {
                orgs = list || [];
                var rows = Ext.Array.map(orgs, function (org) {
                    return {id: org.id, name: org.name};
                });
                S_Org.getStore().setData(rows);
            }, function (error) {
                // 组织候选要求 system.org（仅授 SYSTEM_ADMIN），而流程路由菜单码 workflow.application.view 已授 PLATFORM_OPS。
                // 没有这条失败分支时，普通运营角色看到的是一个静默空下拉。
                S_Org.setEmptyText('组织候选加载失败 (' + (error.title || error.status) + ')');
            });
        }

        function appStoreData() {
            return Ext.Array.map(appList, function (app) {
                return {
                    id: app.id,
                    text: app.applicationName + ' (' + app.applicationCode + ')',
                    bizType: app.bizType
                };
            });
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
            S_BizType.reset();
            S_Org.reset();
            S_Enabled.reset();
            Search();
        }

        function buildForm() {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    anchor: '100%',
                    labelWidth: 78,
                    msgTarget: 'under'
                },
                items: [{
                    xtype: 'combobox',
                    name: 'applicationId',
                    fieldLabel: '目标应用',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'id',
                    store: {fields: ['id', 'text', 'bizType'], data: appStoreData()},
                    allowBlank: false,
                    blankText: '请选择目标流程应用',
                    emptyText: '仅"已发布且启用"的业务绑定应用'
                }, {
                    xtype: 'textfield',
                    name: 'bizType',
                    fieldLabel: '业务类型',
                    readOnly: true,
                    emptyText: '随目标应用自动带出'
                }, {
                    xtype: 'combobox',
                    name: 'organizationId',
                    fieldLabel: '适用组织',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: '', text: '全局默认'}].concat(Ext.Array.map(orgs, function (org) {
                            return {value: org.id, text: org.name};
                        }))
                    },
                    value: ''
                }, {
                    xtype: 'textareafield',
                    name: 'ruleSchema',
                    fieldLabel: '路由规则',
                    height: 120,
                    value: '{}',
                    emptyText: 'JSON 对象；留空或 {} 表示默认路由',
                    validator: function (value) {
                        var text = (value || '').trim();

                        if (!text) {
                            return '';
                        }
                        try {
                            var parsed = JSON.parse(text);

                            if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
                                return '路由规则必须是 JSON 对象';
                            }
                        } catch (e) {
                            return '不是合法 JSON';
                        }
                        return '';
                    }
                }, {
                    xtype: 'numberfield',
                    name: 'priority',
                    fieldLabel: '优先级',
                    value: 0,
                    minValue: 0,
                    decimalPrecision: 0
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
                appField = form.down('[name=applicationId]'),
                bizField = form.down('[name=bizType]'),
                win;

            // bizType 只能来自所选应用，路由与目标应用必须一致
            appField.on('select', function (combo, recs) {
                bizField.setValue(recs[0].get('bizType'));
            });

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑流程路由 · ' + record.get('bizType') : '新增流程路由',
                width: 560,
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
                    applicationId: record.get('applicationId'),
                    bizType: record.get('bizType'),
                    organizationId: record.get('organizationId') || '',
                    ruleSchema: JSON.stringify(record.get('ruleSchema') || {}, null, 2),
                    priority: record.get('priority'),
                    enabled: record.get('enabled')
                });
            }
            win.show();
        }

        function Save(win, record, button, form) {
            var basic = form.getForm(),
                values, ruleText, ruleSchema;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            ruleText = (values.ruleSchema || '').trim();
            try {
                ruleSchema = ruleText ? JSON.parse(ruleText) : {};
            } catch (e) {
                Ext.toast('路由规则不是合法 JSON');
                return;
            }
            if (typeof ruleSchema !== 'object' || ruleSchema === null || Array.isArray(ruleSchema)) {
                Ext.toast('Workflow Route Rule 必须是 JSON 对象。');
                return;
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/workflow/routes/save',
                method: 'POST',
                data: {
                    id: record ? record.get('id') : null,
                    bizType: values.bizType,
                    organizationId: values.organizationId || null,
                    applicationId: values.applicationId,
                    ruleSchema: ruleSchema,
                    priority: Number(values.priority || 0),
                    enabled: values.enabled
                }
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
            Ext.Msg.confirm('删除流程路由',
                '确定删除「' + Ext.String.htmlEncode(record.get('bizType')) + '」的路由配置？该操作不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/workflow/routes/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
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
                DeleteGrid(record);
            }
        });
        //#endregion

        //#region 路由预览
        // resolve-preview：桩内只复刻"默认路由命中 + 优先级/同优先级冲突"判定，带条件规则的求值待真机复测
        function openPreview() {
            var win;

            win = Ext.create('Ext.window.Window', {
                title: '流程路由预览',
                width: 640,
                height: 420,
                modal: true,
                constrain: true,
                layout: {type: 'vbox', align: 'stretch'},
                items: [{
                    xtype: 'form',
                    bodyPadding: '8 12',
                    defaults: {anchor: '100%', labelWidth: 72, msgTarget: 'under'},
                    layout: {type: 'hbox'},
                    items: [{
                        flex: 1,
                        defaults: {labelWidth: 72, msgTarget: 'under', anchor: '96%'},
                        layout: {type: 'vbox', align: 'stretch'},
                        items: [{
                            xtype: 'textfield',
                            name: 'bizType',
                            fieldLabel: '业务类型',
                            allowBlank: false,
                            blankText: '请输入 bizType'
                        }, {
                            xtype: 'combobox',
                            name: 'organizationId',
                            fieldLabel: '组织',
                            editable: false,
                            queryMode: 'local',
                            displayField: 'text',
                            valueField: 'value',
                            store: {
                                fields: ['value', 'text'],
                                data: [{value: '', text: '不限（全局）'}].concat(Ext.Array.map(orgs, function (org) {
                                    return {value: org.id, text: org.name};
                                }))
                            },
                            value: ''
                        }]
                    }, {
                        flex: 1,
                        xtype: 'textareafield',
                        name: 'context',
                        fieldLabel: '上下文',
                        labelWidth: 62,
                        anchor: '96%',
                        value: '{}',
                        emptyText: 'JSON 对象（真实规则求值待真机复测）'
                    }]
                }, {
                    xtype: 'grid',
                    flex: 1,
                    margin: '0 12 12',
                    title: '候选路由',
                    store: {
                        fields: ['routeId', 'applicationCode', 'priority', 'matched'],
                        data: []
                    },
                    columns: [{
                        text: '应用', dataIndex: 'applicationCode', flex: 1
                    }, {
                        text: '优先级', dataIndex: 'priority', width: 80, align: 'center'
                    }, {
                        text: '命中', dataIndex: 'matched', width: 80, align: 'center',
                        renderer: function (value) {
                            return value ? '<span class="hui-tag hui-tag-ok">命中</span>' : '—';
                        }
                    }]
                }],
                buttons: [{
                    text: '关闭',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '运行',
                    handler: function (button) {
                        var form = win.down('form'),
                            values = form.getForm().getValues(),
                            candidateGrid = win.down('grid'),
                            context;

                        if (!form.getForm().isValid()) {
                            return;
                        }
                        try {
                            context = values.context && values.context.trim() ? JSON.parse(values.context) : {};
                        } catch (e) {
                            Ext.toast('上下文不是合法 JSON');
                            return;
                        }
                        button.setDisabled(true).setText('解析中...');
                        Hui.util.Api.request({
                            url: 'admin/workflow/routes/resolve-preview',
                            method: 'POST',
                            data: {
                                bizType: (values.bizType || '').trim(),
                                organizationId: values.organizationId || null,
                                context: context
                            }
                        }).then(function (result) {
                            button.setDisabled(false).setText('运行');
                            candidateGrid.getStore().setData((result && result.candidates) || []);
                            Ext.toast(result && result.selectedRouteId
                                ? '命中路由：' + result.selectedRouteId
                                : '没有匹配的默认路由');
                        }).catch(function (error) {
                            button.setDisabled(false).setText('运行');
                            Ext.toast(error.title || '预览失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            bizField = win.down('[name=bizType]');
            win.show();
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
                text: '新增路由',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openEditor(null);
                }
            }),
            previewBtn = Ext.create('Ext.button.Button', {
                text: '路由预览',
                iconCls: 'x-fa fa-magnifying-glass-chart',
                ui: 'default-toolbar',
                handler: openPreview
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_BizType, S_Org, S_Enabled, searchBtn, resetBtn]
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
                items: [addBtn, previewBtn]
            }]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!orgs.length) {
                loadOrgs().catch(function (error) {
                    Ext.toast(error.title || '组织列表加载失败 (' + error.status + ')');
                });
            }
            if (!appList.length) {
                loadApps().catch(function (error) {
                    Ext.toast(error.title || '目标应用加载失败 (' + error.status + ')');
                });
            }
        });
    }
});
