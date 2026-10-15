/**
 * 存储文件台账：对齐 Core `StorageAdminController` 的七个端点。
 * 上半是物理文件记录（服务端分页，ftpServerCode 是精确相等、keyword 命中 OriginalName/StoredName，
 * Core 没有列举 FTP 服务器的端点，所以服务器编码只能手填），
 * 下半是业务关联：Core 只给了按 bizType+bizId 的正查，没有"按文件反查关联"，
 * 因此关联区要自己填业务标识再点查询，返回的是裸数组（不分页），file 字段是 Core join 出来的。
 * 删文件记录有关联时 Core 抛 403；登记与关联都只写库，不碰 FTP。
 * 菜单身份按 Core sql/seed/006 的行：名称「存储管理」、route sys/storage、权限码 system.storage。
 */
Ext.define('Hui.view.sys.Storage', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-storage',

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
    layout: 'border',

    initComponent: function () {
        var me = this,
            currentBiz = null;

        //#region 查询控件
        var S_Server = Ext.create('Hui.component.ClearText', {
                width: 160,
                emptyText: 'FTP 服务器编码',
                selectOnFocus: true
            }),
            S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '原始名 / 存储名关键字',
                selectOnFocus: true
            });

        function GetSearch() {
            return {
                ftpServerCode: (S_Server.getValue() || '').trim(),
                keyword: (S_Keyword.getValue() || '').trim()
            };
        }

        // 关联区的业务标识：Core 的 GetRelationsAsync(bizType, bizId, bizSubId) 两个前参必给
        var S_BizType = Ext.create('Hui.component.ClearText', {
                width: 160,
                emptyText: '业务类型，如 blog-post',
                selectOnFocus: true
            }),
            S_BizId = Ext.create('Hui.component.ClearText', {
                width: 260,
                emptyText: '业务 ID',
                selectOnFocus: true
            });
        //#endregion

        //#region 加载失败提示
        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            region: 'north',
            margin: '0 0 6 0',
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

        //#region 主表：物理文件记录
        // 服务端分页只认 pageIndex/pageSize，Core 没有排序入参，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'originalName', 'storedName', 'extension', 'contentType', 'fileSize',
                'fileHash', 'ftpServerCode', 'ftpPath', 'isPublic', 'contentUrl', 'createdAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/storage/files'),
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

        function dateText(value) {
            return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
        }

        function sizeText(bytes) {
            var kb = Number(bytes) / 1024;

            return kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb.toFixed(0) + ' KB';
        }

        function subText(value) {
            return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
        }

        var m_grid = Ext.create('Ext.grid.Panel', {
            region: 'center',
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            store: m_store,
            selModel: { mode: 'SINGLE' },
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填写条件后点"查询"加载文件，选中一行可关联到下方业务',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '原始名',
                dataIndex: 'originalName',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '存储名',
                dataIndex: 'storedName',
                width: 150,
                renderer: Hui.util.GridCrud.qtipOf(subText)
            }, {
                text: '大小',
                dataIndex: 'fileSize',
                width: 86,
                align: 'right',
                renderer: sizeText
            }, {
                text: 'Content-Type',
                dataIndex: 'contentType',
                width: 130,
                renderer: Hui.util.GridCrud.qtipOf(subText)
            }, {
                text: '校验和',
                dataIndex: 'fileHash',
                width: 130,
                renderer: Hui.util.GridCrud.qtipOf(subText)
            }, {
                text: 'FTP 服务器',
                dataIndex: 'ftpServerCode',
                width: 100
            }, {
                text: '存储目录',
                dataIndex: 'ftpPath',
                width: 150,
                renderer: Hui.util.GridCrud.qtipOf(subText)
            }, {
                text: '公开',
                dataIndex: 'isPublic',
                width: 66,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">公开' : 'hui-tag-off">私有') + '</span>';
                }
            }, {
                text: '登记时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: dateText
            }, {
                text: '操作',
                width: 96,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="attach">关联</a>' +
                        '<span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_Server, S_Keyword, Ext.create('Ext.button.Button', {
                    text: '查询',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: Search
                }), Ext.create('Ext.button.Button', {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: Reset
                }), Ext.create('Ext.button.Button', {
                    text: '登记物理文件',
                    iconCls: 'x-fa fa-plus',
                    ui: 'default-toolbar',
                    handler: openRegister
                })]
            }]
        });
        //#endregion

        //#region 子表：业务关联（裸数组，Core 不分页）
        var s_store = Ext.create('Ext.data.JsonStore', {
            fields: ['id', 'fileId', 'bizType', 'bizId', 'bizSubId', 'displayName', 'sort', 'file']
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            title: '业务关联',
            region: 'south',
            split: true,
            height: 220,
            minHeight: 140,
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 's_grid' }],
            store: s_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填业务类型与业务 ID 后点"查询关联"',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '排序',
                dataIndex: 'sort',
                width: 66,
                align: 'right'
            }, {
                text: '展示名',
                dataIndex: 'displayName',
                width: 140,
                renderer: Hui.util.GridCrud.qtipOf(subText)
            }, {
                text: '业务',
                dataIndex: 'bizType',
                width: 190,
                renderer: function (value, meta, record) {
                    return Ext.String.htmlEncode(value) + '<span class="hui-cell-sub"> / ' +
                        Ext.String.htmlEncode(record.get('bizId')) + '</span>';
                }
            }, {
                text: '子对象',
                dataIndex: 'bizSubId',
                width: 150,
                renderer: subText
            }, {
                text: '文件',
                dataIndex: 'file',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    // file 是 Core join 出来的 FileStorageDto，理论上不会为空
                    return value ? Ext.String.htmlEncode(value.originalName) +
                        '<span class="hui-cell-sub"> · ' + Ext.String.htmlEncode(value.ftpServerCode) + ' · ' +
                        Ext.String.htmlEncode(value.storedName) + '</span>'
                        : '<span class="hui-cell-sub">文件记录缺失</span>';
                })
            }, {
                text: '操作',
                width: 56,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="detach">解除</a>';
                }
            }],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [S_BizType, S_BizId, Ext.create('Ext.button.Button', {
                    text: '查询关联',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: LoadRelations
                })]
            }]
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
            S_Server.reset();
            S_Keyword.reset();
            Search();
        }

        function BizContext() {
            var bizType = (S_BizType.getValue() || '').trim(),
                bizId = (S_BizId.getValue() || '').trim();

            if (!bizType || !bizId) {
                Ext.toast('业务类型与业务 ID 都要填写');
                return null;
            }
            return { bizType: bizType, bizId: bizId };
        }

        // Core 的 GetRelationsAsync 里 bizType 会 Trim + 小写，输入框里的大小写不影响结果
        function LoadRelations() {
            var biz = BizContext();

            if (!biz) {
                return;
            }
            currentBiz = biz;
            Hui.util.Api.request({
                url: 'admin/storage/relations?bizType=' + encodeURIComponent(biz.bizType) +
                    '&bizId=' + encodeURIComponent(biz.bizId)
            }).then(function (list) {
                s_store.loadData(list || []);
            }).catch(function (error) {
                s_store.removeAll();
                Ext.toast(error.title || '关联加载失败 (' + error.status + ')');
            });
        }

        function openRegister() {
            var form = Ext.create({
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    anchor: '100%',
                    labelWidth: 96,
                    msgTarget: 'under'
                },
                items: [{
                    xtype: 'textfield',
                    name: 'originalName',
                    fieldLabel: '原始文件名',
                    allowBlank: false,
                    blankText: '请输入原始文件名'
                }, {
                    xtype: 'textfield',
                    name: 'storedName',
                    fieldLabel: '存储文件名',
                    allowBlank: false,
                    blankText: '请输入存储文件名'
                }, {
                    xtype: 'textfield',
                    name: 'ftpServerCode',
                    fieldLabel: 'FTP 服务器编码',
                    allowBlank: false,
                    blankText: '请输入 FTP 服务器编码',
                    // Core 的 ServerCode 来自配置（StorageFtpOptions），没有可枚举服务器的端点，只能手填
                    emptyText: '如 ftp-main'
                }, {
                    xtype: 'textfield',
                    name: 'ftpPath',
                    fieldLabel: '存储目录',
                    allowBlank: false,
                    blankText: '请输入存储目录'
                }, {
                    xtype: 'textfield',
                    name: 'extension',
                    fieldLabel: '扩展名',
                    emptyText: '可留空'
                }, {
                    xtype: 'textfield',
                    name: 'contentType',
                    fieldLabel: 'Content-Type',
                    emptyText: '可留空'
                }, {
                    xtype: 'numberfield',
                    name: 'fileSize',
                    fieldLabel: '字节数',
                    allowDecimals: false,
                    minValue: 0,
                    value: 0
                }, {
                    xtype: 'textfield',
                    name: 'fileHash',
                    fieldLabel: '校验和',
                    emptyText: '可留空'
                }, {
                    xtype: 'checkbox',
                    name: 'isPublic',
                    boxLabel: '公开可读',
                    inputValue: true
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '登记物理文件',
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
                    text: '登记',
                    handler: function (button) {
                        var basic = form.getForm(), values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        button.setDisabled(true).setText('登记中...');
                        Hui.util.Api.request({
                            url: 'admin/storage/files/register',
                            method: 'POST',
                            data: {
                                originalName: (values.originalName || '').trim(),
                                storedName: (values.storedName || '').trim(),
                                extension: (values.extension || '').trim() || null,
                                contentType: (values.contentType || '').trim() || null,
                                fileSize: Number(values.fileSize) || 0,
                                fileHash: (values.fileHash || '').trim() || null,
                                ftpServerCode: (values.ftpServerCode || '').trim(),
                                ftpPath: (values.ftpPath || '').trim(),
                                isPublic: !!values.isPublic
                            }
                        }).then(function () {
                            win.close();
                            Ext.toast('文件记录已登记');
                            Search();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('登记');
                            Ext.toast(error.title || '登记失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function openAttach(record) {
            var biz = currentBiz || BizContext();

            if (!biz) {
                return;
            }
            // 幂等：同文件同业务重复 attach 时 Core 直接回原关联 id，不会插第二条
            Hui.util.Api.request({
                url: 'admin/storage/relations/attach',
                method: 'POST',
                data: {
                    fileId: record.get('id'),
                    bizType: biz.bizType,
                    bizId: biz.bizId,
                    bizSubId: null,
                    displayName: record.get('originalName'),
                    sort: 0
                }
            }).then(function () {
                Ext.toast('已关联到 ' + biz.bizType);
                LoadRelations();
            }).catch(function (error) {
                Ext.toast(error.title || '关联失败 (' + error.status + ')');
            });
        }

        function detachRelation(record) {
            var file = record.get('file');

            Ext.Msg.confirm('解除关联',
                '确定解除「' + Ext.String.htmlEncode((file && file.originalName) || record.get('fileId')) +
                '」与该业务的关联？只删关联记录，物理文件不动。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/storage/relations/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已解除');
                        LoadRelations();
                    }).catch(function (error) {
                        Ext.toast(error.title || '解除失败 (' + error.status + ')');
                    });
                });
        }

        function deleteFile(record) {
            Ext.Msg.confirm('删除文件记录',
                '确定删除「' + Ext.String.htmlEncode(record.get('originalName')) +
                '」的物理记录？有关联时 Core 会拒绝，删的也只是台账，不动 FTP 上的文件。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/storage/files/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('文件记录已删除');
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
            switch (target.getAttribute('data-act')) {
                case 'attach':
                    openAttach(record);
                    break;
                case 'delete':
                    deleteFile(record);
                    break;
            }
        });

        s_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'detach') {
                detachRelation(record);
            }
        });
        //#endregion

        me.items = [loadErrorCmp, m_grid, s_grid];

        me.callParent(arguments);
    }
});
