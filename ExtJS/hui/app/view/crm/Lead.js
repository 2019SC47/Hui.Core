/**
 * CRM 线索工作台：主表服务端分页，双击进编辑，选中行带出南侧详情与跟进（主从上下结构）。
 * 契约 Core CrmLeadAdminController（api/v1/admin/crm，统一权限 crm.manage，组织与操作者取 Token 声明）：
 * 编辑必须带详情重查的 expectedRevision 条件更新；跟进按 commandId 幂等重放，同命令不同内容拒绝；
 * 负责人候选取 owners/options（本组织在职员工），不拉全量员工。
 * 客户转换/合并/赢单 Core 未定，且没有删除/状态流转端点，页面不建对应入口。
 */
Ext.define('Hui.view.crm.Lead', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.crm-lead',

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.data.identifier.Uuid',
        'Ext.window.Window'
    ],

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    cls: 'hui-page',
    layout: 'border',

    initComponent: function () {
        var me = this,
            currentLead = null,
            actingLeadId = null,
            pendingActivity = {commandId: null, fingerprint: ''};

        function fmtTime(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        //#region 负责人选项（远程分页）
        function createOwnerOptionStore() {
            return Ext.create('Ext.data.JsonStore', {
                pageSize: 20,
                fields: ['userId', 'employeeNo', 'name'],
                proxy: {
                    type: 'ajax',
                    url: Hui.util.Api.absUrl('admin/crm/owners/options'),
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
                }
            });
        }

        function ownerListTpl() {
            return {
                getInnerTpl: function () {
                    return '<div>{name}<span class="hui-cell-sub">　{employeeNo}</span></div>';
                }
            };
        }
        //#endregion

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '线索标题 / 公司名称',
                selectOnFocus: true
            }),
            S_Owner = Ext.create('Ext.form.field.ComboBox', {
                width: 170,
                emptyText: '负责人',
                store: createOwnerOptionStore(),
                queryMode: 'remote',
                queryParam: 'keyword',
                minChars: 0,
                queryDelay: 250,
                forceSelection: true,
                typeAhead: false,
                displayField: 'name',
                valueField: 'userId',
                listConfig: ownerListTpl()
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                ownerUserId: S_Owner.getValue() || ''
            };
        }
        //#endregion

        //#region 加载失败提示
        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            dock: 'top',
            margin: '0 12 12 12',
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

        //#region 主表：线索
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 50,
            fields: ['id', 'title', 'companyName', 'contactName', 'contactPhone', 'ownerUserId',
                'ownerName', 'description', 'revision', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/crm/leads'),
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
                    var search = GetSearch();

                    store.proxy.extraParams.keyword = search.keyword;
                    store.proxy.extraParams.ownerUserId = search.ownerUserId;
                },
                load: function (store, records, successful, operation) {
                    if (!successful) {
                        showLoadError(Hui.util.Api.buildError(operation));
                        return;
                    }
                    hideLoadError();
                    // 重载后选中行多半是旧实例：还在这页就按 id 回选（联动详情与跟进），不在就清掉南区
                    var again = currentLead ? store.findRecord('id', currentLead.get('id')) : null;

                    if (again) {
                        m_grid.getSelectionModel().select(again);
                    } else {
                        SelectLead(null);
                    }
                }
            }
        });

        var m_grid = Ext.create('Ext.grid.Panel', {
            region: 'center',
            cls: 'hui-erp-grid',
            border: false,
            margin: '0 0 6 0',
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'm_grid'}],
            store: m_store,
            selModel: {mode: 'SINGLE'},
            viewConfig: {
                deferEmptyText: false,
                emptyText: '没有符合条件的线索',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '标题',
                dataIndex: 'title',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '公司名称',
                dataIndex: 'companyName',
                width: 200,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '联系人',
                dataIndex: 'contactName',
                width: 90,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '联系电话',
                dataIndex: 'contactPhone',
                width: 130,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '负责人',
                dataIndex: 'ownerName',
                width: 100,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 140,
                renderer: fmtTime
            }, {
                text: '操作',
                width: 64,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'},
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_Keyword, S_Owner, {
                    text: '查询',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: Search
                }, {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: Reset
                }, '->', {
                    text: '新增线索',
                    iconCls: 'x-fa fa-plus',
                    ui: 'default-toolbar',
                    handler: function () {
                        openEditor(null);
                    }
                }, {
                    text: '刷新列表',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: ReloadGrid
                }]
            }, loadErrorCmp]
        });
        //#endregion

        //#region 南侧：详情 + 跟进
        var detailCmp = Ext.create('Ext.Component', {
            border: false,
            padding: '8 12 6 12',
            tpl: new Ext.XTemplate(
                '<tpl if="!title">',
                '<div class="hui-state-text">先在上方选中一条线索，这里显示详情与跟进记录</div>',
                '</tpl>',
                '<tpl if="title">',
                '<div style="font-weight:600;">{title:htmlEncode}</div>',
                '<div class="hui-cell-sub">{companyName:htmlEncode}',
                '<tpl if="contactName"> · 联系人 {contactName:htmlEncode}</tpl>',
                '<tpl if="contactPhone"> · {contactPhone:htmlEncode}</tpl>',
                '<tpl if="ownerName"> · 负责人 {ownerName:htmlEncode}</tpl>',
                ' · 版本 {revision} · 创建 {createdAt}</div>',
                '<tpl if="description"><div class="hui-cell-sub">{description:htmlEncode}</div></tpl>',
                '</tpl>'
            )
        });

        var s_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 20,
            fields: ['id', 'content', 'occurredAt', 'createdBy', 'createdByName', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/crm/leads'),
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
                load: function (store, records, successful, operation) {
                    if (successful) {
                        return;
                    }
                    // 失败响应还带着上一条线索的旧跟进时会张冠李戴，宁可清空并报原因
                    store.removeAll();
                    var error = Hui.util.Api.buildError(operation);

                    Ext.toast(error.title || '跟进加载失败 (' + error.status + ')');
                }
            }
        });

        var addActivityBtn = Ext.create('Ext.button.Button', {
            text: '登记跟进',
            iconCls: 'x-fa fa-plus',
            ui: 'default-toolbar',
            disabled: true,
            handler: openActivityEditor
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            flex: 1,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 's_grid'}],
            store: s_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '选中线索后这里显示跟进记录',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '发生时间',
                dataIndex: 'occurredAt',
                width: 140,
                renderer: fmtTime
            }, {
                text: '内容',
                dataIndex: 'content',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '登记人',
                dataIndex: 'createdByName',
                width: 110,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '登记时间',
                dataIndex: 'createdAt',
                width: 140,
                renderer: fmtTime
            }],
            bbar: {xtype: 'hui-paging'},
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: [addActivityBtn, '->', {
                    text: '刷新跟进',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: function () {
                        if (currentLead) {
                            s_store.loadPage(s_store.currentPage);
                        }
                    }
                }]
            }]
        });
        //#endregion

        //#region 方法
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_Keyword.reset();
            S_Owner.reset();
            Search();
        }

        function LoadActivities(leadId) {
            s_store.getProxy().url = Hui.util.Api.absUrl('admin/crm/leads/' + leadId + '/activities');
            s_store.loadPage(1);
        }

        function updateDetail(record) {
            if (!record) {
                detailCmp.update({});
                return;
            }
            detailCmp.update({
                title: record.get('title'),
                companyName: record.get('companyName'),
                contactName: record.get('contactName'),
                contactPhone: record.get('contactPhone'),
                ownerName: record.get('ownerName'),
                revision: record.get('revision'),
                createdAt: fmtTime(record.get('createdAt')),
                updatedAt: fmtTime(record.get('updatedAt')),
                description: record.get('description')
            });
        }

        function SelectLead(record) {
            currentLead = record;
            updateDetail(record);
            if (record) {
                LoadActivities(record.get('id'));
            } else {
                s_store.removeAll();
            }
            addActivityBtn.setDisabled(!record);
        }

        function openEditor(record) {
            var isEdit = !!record,
                loaded = {id: isEdit ? record.get('id') : null, revision: null},
                ownerCombo = Ext.create('Ext.form.field.ComboBox', {
                    fieldLabel: '负责人',
                    store: createOwnerOptionStore(),
                    queryMode: 'remote',
                    queryParam: 'keyword',
                    minChars: 0,
                    queryDelay: 250,
                    forceSelection: true,
                    typeAhead: false,
                    allowBlank: false,
                    blankText: '请选择负责人',
                    displayField: 'name',
                    valueField: 'userId',
                    listConfig: ownerListTpl()
                }),
                form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    defaults: {xtype: 'textfield', anchor: '100%', labelWidth: 72, msgTarget: 'under'},
                    items: [{
                        name: 'title', fieldLabel: '线索标题', allowBlank: false,
                        blankText: '请填写线索标题', maxLength: 200
                    }, {
                        name: 'companyName', fieldLabel: '公司名称', allowBlank: false,
                        blankText: '请填写公司名称', maxLength: 200
                    }, {
                        layout: 'column',
                        border: false,
                        defaults: {labelWidth: 72, msgTarget: 'under'},
                        items: [{
                            xtype: 'textfield', columnWidth: 0.5, name: 'contactName',
                            fieldLabel: '联系人', maxLength: 100
                        }, {
                            xtype: 'textfield', columnWidth: 0.5, name: 'contactPhone',
                            fieldLabel: '联系电话', maxLength: 50
                        }]
                    }, ownerCombo, {
                        xtype: 'textareafield', name: 'description', fieldLabel: '备注',
                        height: 72, maxLength: 2000
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑线索 · ' + Ext.String.htmlEncode(record.get('title')) : '新增线索',
                width: 520,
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
                        var payload = {
                            title: (values.title || '').trim(),
                            companyName: (values.companyName || '').trim(),
                            contactName: (values.contactName || '').trim() || null,
                            contactPhone: (values.contactPhone || '').trim() || null,
                            ownerUserId: values.ownerUserId,
                            description: (values.description || '').trim() || null
                        };

                        if (isEdit) {
                            payload.id = loaded.id;
                            payload.expectedRevision = loaded.revision;
                        }
                        button.setDisabled(true).setText('保存中...');
                        Hui.util.Api.request({url: 'admin/crm/leads/save', method: 'POST', data: payload})
                            .then(function () {
                                Ext.toast('保存成功');
                                win.close();
                                if (isEdit) {
                                    ReloadGrid();
                                } else {
                                    // 列表按创建时间倒序，新线索落在第一页
                                    m_store.loadPage(1);
                                }
                            })
                            .catch(function (error) {
                                // 版本冲突等服务端拒绝时保留表单原文，用户刷新核对后自行重试
                                button.setDisabled(false).setText('保存');
                                Ext.toast(error.title || '保存失败 (' + error.status + ')');
                            });
                    }
                }]
            });

            if (isEdit) {
                win.setLoading('读取线索...');
                // 编辑前重查详情拿最新 revision：列表里的版本可能已被跟进推进，直接用会撞"已被修改"
                Hui.util.Api.request({url: 'admin/crm/leads/' + record.get('id'), method: 'GET'})
                    .then(function (dto) {
                        win.setLoading(false);
                        loaded.revision = dto.revision;
                        form.getForm().setValues({
                            title: dto.title,
                            companyName: dto.companyName,
                            contactName: dto.contactName || '',
                            contactPhone: dto.contactPhone || '',
                            description: dto.description || ''
                        });
                        // 远程分页选项不保证含当前负责人，先补一行才能回显姓名而不是裸值
                        if (dto.ownerName && !ownerCombo.getStore().findRecord('userId', dto.ownerUserId)) {
                            ownerCombo.getStore().add({
                                userId: dto.ownerUserId, employeeNo: '', name: dto.ownerName
                            });
                        }
                        ownerCombo.setValue(dto.ownerUserId);
                    })
                    .catch(function (error) {
                        win.close();
                        Ext.toast(error.title || '线索读取失败 (' + error.status + ')');
                    });
            }
            win.show();
        }

        function openActivityEditor() {
            if (!currentLead) {
                return;
            }
            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    defaults: {anchor: '100%', labelWidth: 72, msgTarget: 'under'},
                    items: [{
                        xtype: 'textareafield', name: 'content', fieldLabel: '跟进内容', height: 96,
                        allowBlank: false, blankText: '请填写跟进内容', maxLength: 2000
                    }, {
                        layout: 'column',
                        border: false,
                        defaults: {labelWidth: 72, msgTarget: 'under'},
                        items: [{
                            xtype: 'datefield', columnWidth: 0.5, name: 'occurredDate',
                            fieldLabel: '发生日期', format: 'Y-m-d',
                            allowBlank: false, blankText: '请选择发生日期', value: new Date()
                        }, {
                            xtype: 'timefield', columnWidth: 0.5, name: 'occurredTime',
                            fieldLabel: '时间', format: 'H:i',
                            allowBlank: false, blankText: '请选择发生时间', value: new Date()
                        }]
                    }]
                }),
                win;

            function saveActivity(button) {
                var basic = form.getForm(),
                    content = (basic.findField('content').getValue() || '').trim(),
                    dateValue = basic.findField('occurredDate').getValue(),
                    timeValue = basic.findField('occurredTime').getValue(),
                    occurredAt, fingerprint, commandId;

                if (!basic.isValid()) {
                    return;
                }
                if (actingLeadId === currentLead.get('id')) {
                    return;
                }
                // Core 只收带时区的 ISO8601；页面给日期 + 时间两个框，合成本地时刻再转 UTC
                occurredAt = new Date(dateValue.getFullYear(), dateValue.getMonth(), dateValue.getDate(),
                    timeValue.getHours(), timeValue.getMinutes()).toISOString();
                fingerprint = content + '|' + occurredAt + '|' + currentLead.get('revision');
                // 同一次提交的重试复用 commandId（服务端按命令幂等重放原记录）；
                // 内容/发生时间/版本任一变化必须换新命令，否则命中"同一跟进命令不能用于不同内容"
                if (!pendingActivity.commandId || pendingActivity.fingerprint !== fingerprint) {
                    pendingActivity.commandId = Ext.data.identifier.Uuid.Global.generate();
                    pendingActivity.fingerprint = fingerprint;
                }
                commandId = pendingActivity.commandId;
                actingLeadId = currentLead.get('id');
                button.setDisabled(true).setText('提交中...');
                Hui.util.Api.request({
                    url: 'admin/crm/leads/' + actingLeadId + '/activities',
                    method: 'POST',
                    data: {
                        commandId: commandId,
                        expectedRevision: currentLead.get('revision'),
                        content: content,
                        occurredAt: occurredAt
                    }
                }).then(function (result) {
                    Ext.toast(result && result.replayed ? '该跟进已登记过，保留原记录' : '跟进已登记');
                    pendingActivity.commandId = null;
                    pendingActivity.fingerprint = '';
                    win.close();
                    if (currentLead) {
                        // 服务端把线索版本推进到 leadRevision，先刷新版本再回读跟进
                        currentLead.set('revision', result.leadRevision);
                        updateDetail(currentLead);
                        s_store.loadPage(1);
                    }
                }).catch(function (error) {
                    button.setDisabled(false).setText('保存');
                    Ext.toast(error.title || '登记失败 (' + error.status + ')');
                }).finally(function () {
                    actingLeadId = null;
                });
            }

            win = Ext.create('Ext.window.Window', {
                title: '登记跟进 · ' + Ext.String.htmlEncode(currentLead.get('title')),
                width: 520,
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
                    handler: saveActivity
                }]
            });
            win.show();
        }
        //#endregion

        me.items = [m_grid, {
            xtype: 'panel',
            region: 'south',
            split: true,
            height: 340,
            minHeight: 200,
            border: false,
            layout: {type: 'vbox', align: 'stretch'},
            items: [detailCmp, s_grid]
        }];

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            }
        });
        m_grid.on('itemdblclick', function (view, record) {
            openEditor(record);
        });
        m_grid.on('selectionchange', function (grid, selected) {
            SelectLead(selected[0] || null);
        });

        // 工作台进页即看数据：首页按创建时间倒序给出最近的线索
        me.on('afterrender', Search, {single: true});

        me.callParent(arguments);
    }
});
