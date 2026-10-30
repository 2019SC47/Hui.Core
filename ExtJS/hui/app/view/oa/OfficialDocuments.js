/**
 * 公文管理：查询条 + 主表（服务端分页）+ 详情工作区（基本信息 / 版次记录 / 签发 / 归档 / 传阅）。
 * 字段与 Core 的 OaOfficialDocumentAdminDto / OaOfficialRevisionDto 及各输入契约逐字对齐。
 * 状态机：DRAFT --签发--> ISSUED；归档只发生在 ISSUED 之后，ArchiveStatus NONE --> ARCHIVED。
 * 签发与归档走 CommandId + ExpectedRevision（乐观并发 + 幂等重放），新增版次走 ExpectedRevision 条件更新；
 * 详情与列表在每次写操作后统一回读服务端，界面只呈现已落库事实。
 * 27 号方案 §7.3 要求的「附件」Core 侧暂无字段，本页先不落附件区，已在完成记录向 Core 提需求。
 */
Ext.define('Hui.view.oa.OfficialDocuments', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.oa-official-document',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window',
        'Ext.form.field.Tag'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            current = null,
            detailToken = 0,
            detailCard = null,
            directionMap = {
                INCOMING: {text: '收文', cls: 'hui-tag-warn'},
                OUTGOING: {text: '发文', cls: 'hui-tag-ok'}
            },
            statusMap = {
                DRAFT: {text: '草稿', cls: 'hui-tag-off'},
                ISSUED: {text: '已签发', cls: 'hui-tag-ok'}
            },
            archiveMap = {
                NONE: {text: '未归档', cls: 'hui-tag-off'},
                ARCHIVED: {text: '已归档', cls: 'hui-tag-ok'}
            };

        function newGuid() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
                var rand = Math.random() * 16 | 0,
                    value = ch === 'x' ? rand : (rand & 0x3 | 0x8);

                return value.toString(16);
            });
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(String(value)) : '—';
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function tagOf(map, value) {
            var item = map[value];

            return item
                ? '<span class="hui-tag ' + item.cls + '">' + Ext.String.htmlEncode(item.text) + '</span>'
                : textOrDash(value);
        }

        function directionText(value) {
            return tagOf(directionMap, value);
        }

        function statusText(value) {
            return tagOf(statusMap, value);
        }

        function archiveText(value) {
            return tagOf(archiveMap, value);
        }

        function plainOf(value) {
            return {
                direction: (directionMap[value] || {}).text || value,
                status: (statusMap[value] || {}).text || value,
                archive: (archiveMap[value] || {}).text || value
            };
        }

        function headOf(row) {
            return ((directionMap[row.direction] || {}).text || row.direction) + ' · ' + row.title +
                (row.documentNo ? ' · ' + row.documentNo : '');
        }

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 180,
                emptyText: '标题 / 文号',
                maxLength: 200,
                selectOnFocus: true
            }),
            S_Direction = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部方向'}, {value: 'INCOMING', text: '收文'},
                        {value: 'OUTGOING', text: '发文'}]
                },
                value: ''
            }),
            S_Status = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 'DRAFT', text: '草稿'},
                        {value: 'ISSUED', text: '已签发'}]
                },
                value: ''
            }),
            S_Archive = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部归档'}, {value: 'NONE', text: '未归档'},
                        {value: 'ARCHIVED', text: '已归档'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                direction: S_Direction.getValue() || '',
                status: S_Status.getValue() || '',
                archiveStatus: S_Archive.getValue() || ''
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
            fields: ['id', 'direction', 'title', 'documentNo', 'currentRevisionId', 'issuedRevisionId',
                'status', 'archiveStatus', 'revision', 'issuedAt', 'archivedAt', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/oa/official-documents'),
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
                    if (!successful) {
                        showLoadError(Hui.util.Api.buildError(operation));
                        return;
                    }
                    hideLoadError();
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
                emptyText: '没有符合条件的公文',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '标题',
                dataIndex: 'title',
                width: 240,
                renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {
                text: '方向',
                dataIndex: 'direction',
                width: 90,
                align: 'center',
                renderer: directionText
            }, {
                text: '文号',
                dataIndex: 'documentNo',
                width: 160,
                renderer: textOrDash
            }, {
                text: '状态',
                dataIndex: 'status',
                width: 100,
                renderer: statusText
            }, {
                text: '归档',
                dataIndex: 'archiveStatus',
                width: 100,
                renderer: archiveText
            }, {
                text: '签发时间',
                dataIndex: 'issuedAt',
                width: 140,
                renderer: timeText
            }, {
                text: '归档时间',
                dataIndex: 'archivedAt',
                flex: 1,
                renderer: timeText
            }, {
                text: '操作', width: 90, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="open">详情</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });

        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target) {
                openDetail(record);
            }
        });

        m_grid.on('rowdblclick', function (view, record) {
            openDetail(record);
        });
        //#endregion

        //#region 版次记录
        var rev_store = Ext.create('Ext.data.JsonStore', {
            fields: ['id', 'documentId', 'versionNo', 'content', 'checksum', 'createdBy', 'createdAt'],
            proxy: {
                type: 'ajax',
                // URL 按当前公文动态设置，一个 Store 服务所有公文。
                url: '',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {
                    type: 'json',
                    rootProperty: 'data'
                }
            },
            listeners: {
                beforeload: function (store) {
                    if (!current) {
                        return false;
                    }
                    store.proxy.url = Hui.util.Api.absUrl(
                        'admin/oa/official-documents/' + current.id + '/revisions');
                },
                load: function (store, rows, successful, operation) {
                    var error;

                    if (successful) {
                        return;
                    }
                    error = Hui.util.Api.buildError(operation);
                    Ext.toast(error.title || '版次读取失败 (' + error.status + ')');
                }
            }
        });

        var rev_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            flex: 1,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'rev_grid'}],
            store: rev_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '这份公文还没有版次',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '版次',
                dataIndex: 'versionNo',
                width: 80,
                align: 'center',
                renderer: function (value) {
                    return value ? '第 ' + value + ' 版' : '—';
                }
            }, {
                text: '创建时间',
                dataIndex: 'createdAt',
                width: 150,
                renderer: timeText
            }, {
                text: '校验码',
                dataIndex: 'checksum',
                width: 200,
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(String(value).slice(0, 16)) + '…' : '—';
                }
            }, {
                text: '内容',
                dataIndex: 'content',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(String(value).replace(/\s+/g, ' ').slice(0, 60)) : '—';
                })
            }, {
                text: '操作', width: 80, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="preview">查看</a>';
                }
            }]
        });

        rev_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target) {
                openPreview(record.getData());
            }
        });
        //#endregion

        //#region 详情
        var d_direction = Ext.create('Ext.form.field.Display', {fieldLabel: '方向', columnWidth: 0.25, value: '—'}),
            d_title = Ext.create('Ext.form.field.Display', {fieldLabel: '标题', columnWidth: 0.5, htmlEncode: true, value: '—'}),
            d_documentNo = Ext.create('Ext.form.field.Display', {fieldLabel: '文号', columnWidth: 0.25, value: '—'}),
            d_status = Ext.create('Ext.form.field.Display', {fieldLabel: '状态', columnWidth: 0.25, value: '—'}),
            d_archive = Ext.create('Ext.form.field.Display', {fieldLabel: '归档', columnWidth: 0.25, value: '—'}),
            d_revision = Ext.create('Ext.form.field.Display', {fieldLabel: '已修改次数', columnWidth: 0.25, value: '—'}),
            d_currentVersion = Ext.create('Ext.form.field.Display', {fieldLabel: '当前版次', columnWidth: 0.25, value: '—'}),
            d_issuedAt = Ext.create('Ext.form.field.Display', {fieldLabel: '签发时间', columnWidth: 0.25, value: '—'}),
            d_archivedAt = Ext.create('Ext.form.field.Display', {fieldLabel: '归档时间', columnWidth: 0.25, value: '—'}),
            d_createdAt = Ext.create('Ext.form.field.Display', {fieldLabel: '创建时间', columnWidth: 0.25, value: '—'}),
            d_note = Ext.create('Ext.form.field.Display', {hideLabel: true, columnWidth: 1, value: ''}),
            d_form = Ext.create('Ext.form.Panel', {
                cls: 'view-readonly-form',
                border: false,
                bodyPadding: '15 60 15 60',
                height: 190,
                scrollable: 'y',
                defaults: {
                    labelWidth: 90,
                    labelAlign: 'right',
                    minHeight: 24,
                    margin: '0 40 0 0'
                },
                items: [{
                    xtype: 'fieldcontainer',
                    layout: 'column',
                    anchor: '100%',
                    margin: '15 0',
                    padding: '10 0',
                    defaults: {
                        labelWidth: 90,
                        labelAlign: 'right',
                        minHeight: 24,
                        margin: '0 40 0 0'
                    },
                    items: [d_direction, d_documentNo, d_status, d_archive,
                        d_title, d_currentVersion, d_issuedAt, d_archivedAt,
                        d_revision, d_createdAt, d_note]
                }]
            }),
            btnAddRevision = Ext.create('Ext.button.Button', {
                text: '新增版次',
                iconCls: 'x-fa fa-file-circle-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openRevisionDialog(current);
                }
            }),
            btnIssue = Ext.create('Ext.button.Button', {
                text: '签发',
                iconCls: 'x-fa fa-stamp',
                ui: 'default-toolbar',
                handler: function () {
                    openIssueDialog(current);
                }
            }),
            btnArchive = Ext.create('Ext.button.Button', {
                text: '归档',
                iconCls: 'x-fa fa-box-archive',
                ui: 'default-toolbar',
                handler: function () {
                    openArchiveDialog(current);
                }
            }),
            btnCirculation = Ext.create('Ext.button.Button', {
                text: '发起传阅',
                iconCls: 'x-fa fa-share-nodes',
                ui: 'default-toolbar',
                handler: function () {
                    openCirculationDialog(current);
                }
            }),
            btnRefresh = Ext.create('Ext.button.Button', {
                text: '重新读取',
                iconCls: 'x-fa fa-refresh',
                ui: 'default-toolbar',
                handler: function () {
                    if (current) {
                        loadDetail(current.id);
                    }
                }
            }),
            btnBack = Ext.create('Ext.button.Button', {
                text: '返回列表',
                iconCls: 'x-fa fa-list',
                ui: 'default-toolbar',
                handler: backToList
            }),
            crumbCurrent = Ext.create('Ext.Component', {
                cls: 'hui-crumb-current',
                html: '公文详情'
            }),
            crumbList = Ext.create('Ext.Component', {
                cls: 'hui-crumb-item',
                html: '公文管理',
                listeners: {
                    element: 'el',
                    click: backToList
                }
            }),
            crumbBar = Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-page-crumb',
                height: 32,
                padding: '0 6',
                hidden: true,
                items: [crumbList, {xtype: 'component', cls: 'hui-crumb-sep', html: '/'}, crumbCurrent, '->']
            });

        // 高风险动作按 Core 权限码出门（seed/042 把签发 / 归档拆成 oa.official-document.issue / .archive），
        // 缺码时按钮留在原地但不可点，服务端仍是唯一裁判
        function canAction(code) {
            return !!(window.AppPermissions && window.AppPermissions.can(code));
        }

        // 操作入口完全按服务端状态门控，与 Core 的 status/archiveStatus 约束一一对应。
        function applyState(dto) {
            var hasRevision = !!(dto && dto.currentRevision),
                canIssue = canAction('oa.official-document.issue'),
                canArchive = canAction('oa.official-document.archive');

            btnAddRevision.setHidden(!dto || dto.status !== 'DRAFT');
            btnIssue.setHidden(!(dto && dto.status === 'DRAFT' && hasRevision));
            btnIssue.setDisabled(!canIssue);
            btnIssue.setTooltip(canIssue ? '' : '缺少「公文签发」权限');
            btnArchive.setHidden(!(dto && dto.status === 'ISSUED' && dto.archiveStatus === 'NONE'));
            btnArchive.setDisabled(!canArchive);
            btnArchive.setTooltip(canArchive ? '' : '缺少「公文归档」权限');
            btnCirculation.setHidden(!(dto && dto.status === 'ISSUED' && dto.issuedRevisionId));
            btnRefresh.setHidden(false);
            d_note.setValue(dto
                ? '草稿可反复新增版次；签发会冻结所选版次并写入正式公文号，签发后不能再新增版次；归档在签发之后进行。'
                : '');
        }

        function fillDetail(dto) {
            current = dto;
            d_direction.setValue((directionMap[dto.direction] || {}).text || dto.direction || '—');
            d_title.setValue(dto.title || '—');
            d_documentNo.setValue(dto.documentNo || '—');
            d_status.setValue((statusMap[dto.status] || {}).text || dto.status || '—');
            d_archive.setValue((archiveMap[dto.archiveStatus] || {}).text || dto.archiveStatus || '—');
            d_revision.setValue('R' + dto.revision);
            d_currentVersion.setValue(dto.currentRevision ? '第 ' + dto.currentRevision.versionNo + ' 版' : '—');
            d_issuedAt.setValue(timeText(dto.issuedAt));
            d_archivedAt.setValue(timeText(dto.archivedAt));
            d_createdAt.setValue(timeText(dto.createdAt));
            applyState(dto);
            crumbCurrent.setHtml(Ext.String.htmlEncode(headOf(dto)));
            rev_store.load();
        }

        // 写操作后统一回读详情，页面始终展示服务端已落库的数据。
        // 连点不同行时后发的请求可能先回，旧响应会把详情与 current 覆盖回上一条，
        // 后续签发/归档就会作用在列表已不显示的单据上。
        function loadDetail(id) {
            var token = ++detailToken;

            return Hui.util.Api.request({url: 'admin/oa/official-documents/' + id}).then(function (dto) {
                if (token === detailToken) {
                    fillDetail(dto);
                }
            }, function (error) {
                if (token !== detailToken) {
                    return;
                }
                Ext.toast((error && error.title) || '详情读取失败 (' + error.status + ')');
                backToList();
            });
        }

        function ensureDetailCard() {
            if (detailCard) {
                return detailCard;
            }
            // 详情按基本信息与版次记录两个可折叠区块展示。
            detailCard = Ext.create('Ext.panel.Panel', {
                scrollable: true,
                bodyPadding: '0 0 8',
                items: [{
                    xtype: 'panel',
                    ui: 'light',
                    collapsible: true,
                    height: 224,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">基本信息</div>',
                        style: 'background-color: #F5F5F5;cursor: pointer;' +
                            'border-bottom-width: 2px !important;border-bottom-style: solid !important;border-bottom-color: #E1E1E1 !important;',
                        listeners: {
                            click: function (header) {
                                header.up('panel').toggleCollapse();
                            }
                        }
                    },
                    padding: 0,
                    margin: '12 12 0',
                    style: 'border: 2px solid #DFDFDF;border-radius: 10px;',
                    layout: 'fit',
                    items: [d_form]
                }, {
                    xtype: 'panel',
                    ui: 'light',
                    collapsible: true,
                    height: 340,
                    header: {
                        xtype: 'header',
                        title: '<div style="font-weight: bolder;color: #3E3E3E">版次记录</div>',
                        style: 'background-color: #F5F5F5;cursor: pointer;' +
                            'border-bottom-width: 2px !important;border-bottom-style: solid !important;border-bottom-color: #E1E1E1 !important;',
                        listeners: {
                            click: function (header) {
                                header.up('panel').toggleCollapse();
                            }
                        }
                    },
                    padding: 0,
                    margin: '20 12 0',
                    style: 'border: 2px solid #DFDFDF;border-radius: 10px;',
                    layout: 'fit',
                    items: [rev_grid]
                }],
                dockedItems: [{
                    xtype: 'toolbar',
                    dock: 'bottom',
                    cls: 'hui-action-toolbar',
                    items: ['->', btnBack, btnRefresh, '-', btnAddRevision, btnIssue, btnArchive, btnCirculation]
                }]
            });
            cardContainer.add(detailCard);
            return detailCard;
        }

        function openDetail(record) {
            ensureDetailCard();
            crumbBar.setHidden(false);
            cardContainer.setActiveItem(detailCard);
            loadDetail(record.get('id'));
        }

        function backToList() {
            detailToken++;
            current = null;
            crumbBar.setHidden(true);
            cardContainer.setActiveItem(listCard);
        }

        function afterMutation(id) {
            ReloadGrid();
            if (current && current.id === id) {
                loadDetail(id);
            }
        }
        //#endregion

        //#region 窗口：新建 / 新增版次 / 签发 / 归档 / 传阅 / 版次内容
        function openCreateDialog() {
            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 76, msgTarget: 'under'},
                    items: [{
                        xtype: 'radiogroup',
                        fieldLabel: '方向',
                        columns: 2,
                        items: [
                            {boxLabel: '发文 OUTGOING', name: 'direction', inputValue: 'OUTGOING', checked: true},
                            {boxLabel: '收文 INCOMING', name: 'direction', inputValue: 'INCOMING'}
                        ]
                    }, {
                        xtype: 'textfield',
                        name: 'title',
                        fieldLabel: '标题',
                        maxLength: 200,
                        allowBlank: false,
                        blankText: '公文标题不能为空',
                        selectOnFocus: true,
                        emptyText: '如“关于调整采购流程的通知”'
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '新建公文',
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
                    text: '创建',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('提交中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/official-documents',
                            method: 'POST',
                            data: {
                                direction: values.direction || 'OUTGOING',
                                title: (values.title || '').trim()
                            }
                        }).then(function (createdId) {
                            Ext.toast('公文已创建');
                            win.close();
                            ReloadGrid();
                            ensureDetailCard();
                            crumbBar.setHidden(false);
                            cardContainer.setActiveItem(detailCard);
                            loadDetail(createdId);
                        }).catch(function (error) {
                            button.setDisabled(false).setText('创建');
                            Ext.toast((error && error.title) || '创建失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openRevisionDialog(target) {
            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 76, msgTarget: 'under'},
                    items: [{
                        xtype: 'textareafield',
                        name: 'content',
                        fieldLabel: '公文内容',
                        height: 200,
                        allowBlank: false,
                        blankText: '公文内容不能为空',
                        emptyText: '本次版次正文'
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '新增版次 · ' + Ext.String.htmlEncode(target.title),
                width: 560,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存版次',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('提交中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/official-documents/' + target.id + '/revisions',
                            method: 'POST',
                            data: {
                                expectedRevision: target.revision,
                                content: values.content
                            }
                        }).then(function () {
                            Ext.toast('版次已新增');
                            win.close();
                            afterMutation(target.id);
                        }).catch(function (error) {
                            button.setDisabled(false).setText('保存版次');
                            Ext.toast((error && error.title) || '保存失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openIssueDialog(target) {
            var revisions = rev_store.getRange().map(function (record) {
                    return {value: record.get('id'), text: '第 ' + record.get('versionNo') + ' 版'};
                }),
                form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 76, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield',
                        fieldLabel: '公文',
                        htmlEncode: true,
                        value: headOf(target)
                    }, {
                        xtype: 'combobox',
                        name: 'revisionId',
                        fieldLabel: '版次',
                        editable: false,
                        queryMode: 'local',
                        displayField: 'text',
                        valueField: 'value',
                        allowBlank: false,
                        blankText: '请选择要签发的版次',
                        store: {fields: ['value', 'text'], data: revisions},
                        value: target.currentRevisionId || null
                    }, {
                        xtype: 'textfield',
                        name: 'documentNo',
                        fieldLabel: '公文号',
                        maxLength: 80,
                        allowBlank: false,
                        blankText: '公文号不能为空',
                        selectOnFocus: true,
                        emptyText: '如 Hui办发〔2026〕12号'
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        value: '签发后版次冻结，不可再新增版次。'
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '签发公文',
                width: 500,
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
                    text: '签发',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('提交中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/official-documents/' + target.id + '/issue',
                            method: 'POST',
                            data: {
                                revisionId: values.revisionId,
                                documentNo: (values.documentNo || '').trim(),
                                commandId: newGuid(),
                                expectedRevision: target.revision
                            }
                        }).then(function () {
                            Ext.toast('公文已签发');
                            win.close();
                            afterMutation(target.id);
                        }).catch(function (error) {
                            button.setDisabled(false).setText('签发');
                            Ext.toast((error && error.title) || '签发失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openArchiveDialog(target) {
            var form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 76, msgTarget: 'under'},
                    items: [{
                        xtype: 'displayfield',
                        fieldLabel: '公文',
                        htmlEncode: true,
                        value: headOf(target)
                    }, {
                        xtype: 'displayfield',
                        hideLabel: true,
                        value: '归档后公文进入终态，不能再签发或传阅。'
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '归档公文',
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
                    text: '确认归档',
                    handler: function (button) {
                        button.setDisabled(true).setText('提交中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/official-documents/' + target.id + '/archive',
                            method: 'POST',
                            data: {
                                commandId: newGuid(),
                                expectedRevision: target.revision
                            }
                        }).then(function () {
                            Ext.toast('公文已归档');
                            win.close();
                            afterMutation(target.id);
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确认归档');
                            Ext.toast((error && error.title) || '归档失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openCirculationDialog(target) {
            var recipientStore = Ext.create('Ext.data.JsonStore', {
                    pageSize: 50,
                    // 传阅接收人存的是用户ID，用 userId 作主键避免与员工ID串用。
                    fields: ['userId', 'name', 'employeeNo'],
                    idProperty: 'userId',
                    proxy: {
                        type: 'ajax',
                        url: Hui.util.Api.absUrl('admin/system/employees'),
                        extraParams: {state: 1},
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
                }),
                form = Ext.create('Ext.form.Panel', {
                    bodyPadding: 16,
                    border: false,
                    defaults: {anchor: '100%', labelWidth: 76, msgTarget: 'under'},
                    items: [{
                        xtype: 'textfield',
                        name: 'title',
                        fieldLabel: '传阅标题',
                        maxLength: 200,
                        emptyText: '默认取公文标题',
                        value: target.title
                    }, {
                        xtype: 'datefield',
                        name: 'dueAt',
                        fieldLabel: '传阅截止',
                        format: 'Y-m-d',
                        submitFormat: 'Y-m-d',
                        emptyText: '可选'
                    }, {
                        xtype: 'tagfield',
                        name: 'recipientUserIds',
                        fieldLabel: '接收人',
                        displayField: 'name',
                        valueField: 'userId',
                        queryMode: 'remote',
                        queryParam: 'keyword',
                        minChars: 0,
                        queryDelay: 250,
                        forceSelection: true,
                        store: recipientStore,
                        allowBlank: false,
                        blankText: '传阅接收人不能为空',
                        emptyText: '输入姓名或工号搜索，可多选（最多 500 人）',
                        listConfig: {
                            getInnerTpl: function () {
                                return '<div>{name}<span class="hui-cell-sub">　{employeeNo}</span></div>';
                            }
                        }
                    }]
                }),
                win;

            win = Ext.create('Ext.window.Window', {
                title: '发起传阅 · ' + Ext.String.htmlEncode(target.title),
                width: 560,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '发起',
                    handler: function (button) {
                        var basic = form.getForm(),
                            values,
                            recipients;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        recipients = values.recipientUserIds || [];
                        if (!Ext.isArray(recipients)) {
                            recipients = [recipients];
                        }
                        if (recipients.length > 500) {
                            Ext.toast('传阅接收人不能为空且最多 500 人');
                            return;
                        }
                        button.setDisabled(true).setText('提交中...');
                        Hui.util.Api.request({
                            url: 'admin/oa/official-documents/' + target.id + '/circulations',
                            method: 'POST',
                            data: {
                                revisionId: target.issuedRevisionId,
                                title: (values.title || '').trim() || null,
                                dueAt: values.dueAt ? String(values.dueAt) + 'T00:00:00' : null,
                                recipientUserIds: recipients
                            }
                        }).then(function () {
                            Ext.toast('传阅已发起');
                            win.close();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('发起');
                            Ext.toast((error && error.title) || '发起失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openPreview(revision) {
            var win = Ext.create('Ext.window.Window', {
                title: '版次内容 · 第 ' + revision.versionNo + ' 版',
                width: 620,
                height: 480,
                modal: true,
                constrain: true,
                scrollable: 'y',
                bodyPadding: 16,
                html: '<div style="white-space:pre-wrap;line-height:1.7">' +
                    Ext.String.htmlEncode(revision.content || '') + '</div>',
                buttons: [{
                    text: '关闭',
                    handler: function () {
                        win.close();
                    }
                }]
            });

            win.show();
        }
        //#endregion

        //#region 工具条与卡片容器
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
                text: '新建公文',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: openCreateDialog
            }),
            queryBar = Ext.create('Ext.toolbar.Toolbar', {
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [S_Keyword, S_Direction, S_Status, S_Archive, searchBtn, resetBtn]
            }),
            listCard = Ext.create('Ext.panel.Panel', {
                layout: {
                    type: 'vbox',
                    align: 'stretch'
                },
                items: [queryBar, loadErrorCmp, {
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
                        items: [addBtn, {
                            xtype: 'tbspacer',
                            width: 8
                        }, {
                            xtype: 'label',
                            cls: 'hui-cell-sub',
                            text: '双击一行进详情；草稿可新增版次并签发，签发后可归档或发起传阅。'
                        }]
                    }]
                }]
            }),
            cardContainer = Ext.create('Ext.container.Container', {
                layout: 'card',
                flex: 1,
                items: [listCard]
            });
        //#endregion

        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_Keyword.reset();
            S_Direction.setValue('');
            S_Status.setValue('');
            S_Archive.setValue('');
            Search();
        }

        me.items = [crumbBar, cardContainer];

        me.callParent(arguments);

        me.on('afterrender', Search, me, {single: true});
    }
});
