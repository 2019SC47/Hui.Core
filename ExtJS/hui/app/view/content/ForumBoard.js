/**
 * 论坛版块与版主维护：Core 的 `GET admin/forum/boards`、`GET admin/forum/board-managers` 都是裸数组，
 * 写端点同样只有单条 `POST boards/save` 与 `DELETE boards/{id}`，版主是 `POST board-managers` + `DELETE board-managers/{boardId}/{userId}`。
 * 沿用 sys/Config 的行内编辑 + 串行提交形态，右半按选中版块联动版主。
 */
Ext.define('Hui.view.content.ForumBoard', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.content-forum-board',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.Api',
        'Hui.util.GridCrud',
        'Hui.util.UserNames',
        'Hui.component.PagingBar'
    ],

    cls: 'hui-page',
    layout: 'border',

    initComponent: function () {
        var me = this,
            requiredMark = ' <span class="hui-required">*</span>',
            boards = [],
            // 任命按钮没有禁用态，双击会对同一"版块/用户"重复 POST；移除同理重复 DELETE，
            // 两类操作按同一对键挡在途
            managerActingId = null;

        //#region 版块候选
        function boardText(parentId) {
            var found = Ext.Array.findBy(boards, function (item) {
                return item.id === parentId;
            });
            return found ? Ext.String.htmlEncode(found.name) : '<span class="hui-cell-sub">顶级</span>';
        }

        // Core 只给扁平 parentId 列表，这里按父子顺序摊平，子版块名前一格缩进
        function flattenBoards(parentId, level, banned) {
            var result = [];

            Ext.Array.each(boards, function (board) {
                if ((board.parentId || null) !== (parentId || null) || banned[board.id]) {
                    return;
                }
                result.push({ value: board.id, text: Ext.String.repeat('　', level) + board.name });
                result = result.concat(flattenBoards(board.id, level + 1, banned));
            });
            return result;
        }

        // 上级不能是自己或自己的子孙，否则 Core 会按循环引用拒绝
        function parentOptions(excludeId) {
            var banned = {};

            if (excludeId) {
                banned[excludeId] = true;
                (function collect(parentId) {
                    Ext.Array.each(boards, function (board) {
                        if ((board.parentId || null) === parentId && !banned[board.id]) {
                            banned[board.id] = true;
                            collect(board.id);
                        }
                    });
                })(excludeId);
            }
            return [{ value: '', text: '顶级' }].concat(flattenBoards(null, 1, banned));
        }
        //#endregion

        //#region 版块表
        var parentCombo = Ext.create('Ext.form.field.ComboBox', {
            editable: false,
            queryMode: 'local',
            displayField: 'text',
            valueField: 'value',
            store: { fields: ['value', 'text'], data: [{ value: '', text: '顶级' }] }
        });

        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'parentId', 'code', 'name', 'description', 'icon', 'sort', 'enabled'],
            proxy: {
                type: 'memory',
                enablePaging: true,
                reader: { type: 'json' }
            }
        });

        var m_grid = Ext.create('Ext.grid.Panel', {
            region: 'center',
            cls: 'hui-erp-grid',
            border: false,
            margin: '0 0 6 0',
            sortableColumns: false,
            store: m_store,
            selModel: {
                selType: 'checkboxmodel',
                mode: 'SINGLE',
                ignoreRightMouseSelection: true
            },
            plugins: [
                { ptype: 'pLayout', layoutKey: 'm_grid' },
                { ptype: 'cellediting', clicksToEdit: 1 }
            ],
            viewConfig: {
                deferEmptyText: false,
                emptyText: '点"新增"加一行，单击单元格直接改，改完点"保存"',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '版块编码' + requiredMark,
                dataIndex: 'code',
                width: 150,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '版块编码必填', selectOnFocus: true }
            }, {
                text: '版块名称' + requiredMark,
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 150,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '版块名称必填', selectOnFocus: true }
            }, {
                text: '上级版块',
                dataIndex: 'parentId',
                width: 150,
                editor: parentCombo,
                renderer: boardText
            }, {
                text: '图标',
                dataIndex: 'icon',
                width: 140,
                editor: { xtype: 'textfield', emptyText: 'x-fa fa-xxx', selectOnFocus: true },
                renderer: function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                }
            }, {
                text: '说明',
                dataIndex: 'description',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip,
                editor: { xtype: 'textfield', selectOnFocus: true }
            }, {
                xtype: 'numbercolumn',
                text: '排序',
                dataIndex: 'sort',
                width: 76,
                align: 'right',
                format: '0',
                editor: { xtype: 'numberfield', allowBlank: false, minValue: 0, decimalPrecision: 0 }
            }, {
                xtype: 'checkcolumn',
                text: '启用',
                dataIndex: 'enabled',
                width: 56,
                align: 'center'
            }],
            bbar: { xtype: 'hui-paging' }
        });
        //#endregion

        //#region 版主表
        var b_store = Ext.create('Ext.data.JsonStore', {
            fields: ['boardId', 'userId', 'account', 'nickname', 'createdAt'],
            proxy: { type: 'memory', reader: { type: 'json' } }
        });

        var b_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            store: b_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '上方选中一个版块',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '账号',
                dataIndex: 'account',
                width: 120
            }, {
                text: '昵称',
                dataIndex: 'nickname',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '—';
                })
            }, {
                text: '任命时间',
                dataIndex: 'createdAt',
                width: 130,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
                }
            }, {
                text: '操作',
                width: 62,
                menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="unbind">移除</a>';
                }
            }]
        });
        //#endregion

        //#region 各种方法
        function LoadBoards(keepSelection) {
            var selectedId = keepSelection && m_grid.getSelectionModel().getLastSelected(),
                recordId = selectedId ? selectedId.get('id') : null;

            return Hui.util.Api.request({ url: 'admin/forum/boards' }).then(function (list) {
                boards = list || [];
                m_store.getProxy().setData(boards);
                m_store.loadPage(1);

                if (recordId) {
                    var again = Ext.Array.findBy(boards, function (item) {
                        return item.id === recordId;
                    });
                    if (again) {
                        m_grid.getSelectionModel().select(m_store.getById(again.id));
                    }
                }
            }).catch(function (error) {
                Ext.toast(error.title || '版块列表加载失败 (' + error.status + ')');
            });
        }

        function LoadManagers(boardId) {
            if (!boardId) {
                b_store.removeAll();
                b_grid.setTitle('版主');
                return;
            }
            Hui.util.Api.request({
                url: 'admin/forum/board-managers',
                method: 'GET',
                params: { boardId: boardId }
            }).then(function (list) {
                b_store.loadData(list || [], false);
                b_grid.setTitle('版主 · ' + boardTextOf(boardId));
            }).catch(function (error) {
                Ext.toast(error.title || '版主列表加载失败 (' + error.status + ')');
            });
        }

        function boardTextOf(boardId) {
            var found = Ext.Array.findBy(boards, function (item) {
                return item.id === boardId;
            });
            return found ? found.name : boardId;
        }

        function addRow() {
            Hui.util.GridCrud.insertRow(m_grid, {
                parentId: null,
                code: '',
                name: '',
                description: null,
                icon: null,
                sort: (boards.length + 1) * 10,
                enabled: true
            });
        }

        function buildPayload(record) {
            return {
                id: Hui.util.GridCrud.idOf(record),
                parentId: record.get('parentId') || null,
                code: (record.get('code') || '').trim(),
                name: (record.get('name') || '').trim(),
                description: (record.get('description') || '').trim() || null,
                icon: (record.get('icon') || '').trim() || null,
                sort: Number(record.get('sort') || 0),
                enabled: record.get('enabled') !== false
            };
        }

        function saveRows(button) {
            Hui.util.GridCrud.saveRows({
                grid: m_grid,
                url: 'admin/forum/boards/save',
                label: '版块',
                button: button,
                reload: function () {
                    return LoadBoards(true);
                },
                buildPayload: buildPayload,
                validate: function (payload) {
                    return payload.code && payload.name ? null : '新行的版块编码与名称必填，已跳过';
                }
            });
        }

        function deleteRows() {
            Hui.util.GridCrud.deleteRows({
                grid: m_grid,
                url: 'admin/forum/boards',
                label: '版块',
                title: '删除版块',
                prompt: '先点选要删除的版块',
                confirmText: function (records) {
                    return '确定删除版块「' + Ext.String.htmlEncode(records[0].get('name')) +
                        '」？有子版块或已有主题时后端会拒绝。';
                },
                reload: LoadManagersEmpty
            });
        }

        // 删掉的多半正是当前选中的版块，版主表跟着清空，避免显示已删版块的残留
        function LoadManagersEmpty() {
            LoadManagers(null);
            return LoadBoards(false);
        }

        function bindManager() {
            var board = m_grid.getSelectionModel().getLastSelected();

            if (!board) {
                Ext.toast('先在上方选中一个版块');
                return;
            }
            var actingKey = board.get('id') + '/' + Manager_User.getValue();

            if (managerActingId === actingKey) {
                return;
            }
            managerActingId = actingKey;
            Hui.util.Api.request({
                url: 'admin/forum/board-managers',
                method: 'POST',
                data: { boardId: board.get('id'), userId: Manager_User.getValue() }
            }).then(function () {
                Ext.toast('已任命版主');
                LoadManagers(board.get('id'));
            }).catch(function (error) {
                Ext.toast(error.title || '任命失败 (' + error.status + ')');
            }).finally(function () {
                managerActingId = null;
            });
        }

        function unbindManager(record) {
            Ext.Msg.confirm('移除版主',
                '确定移除「' + Ext.String.htmlEncode(record.get('nickname') || record.get('account')) + '」的版主身份？',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    var actingKey = record.get('boardId') + '/' + record.get('userId');

                    if (managerActingId === actingKey) {
                        return;
                    }
                    managerActingId = actingKey;
                    Hui.util.Api.request({
                        url: 'admin/forum/board-managers/' + record.get('boardId') + '/' + record.get('userId'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已移除');
                        LoadManagers(record.get('boardId'));
                    }).catch(function (error) {
                        Ext.toast(error.title || '移除失败 (' + error.status + ')');
                    }).finally(function () {
                        managerActingId = null;
                    });
                });
        }
        //#endregion

        //#region 查询控件与工具条
        var Manager_User = Hui.util.UserNames.combo({
                emptyText: '选择用户',
                width: 190
            });

        var addBtn = Ext.create('Ext.button.Button', {
                text: '新增',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: addRow
            }),
            saveBtn = Ext.create('Ext.button.Button', {
                text: '保存',
                iconCls: 'x-fa fa-floppy-disk',
                ui: 'default-toolbar',
                handler: function (button) {
                    saveRows(button);
                }
            }),
            deleteBtn = Ext.create('Ext.button.Button', {
                text: '删除',
                iconCls: 'x-fa fa-trash',
                ui: 'default-toolbar',
                handler: deleteRows
            }),
            reloadBtn = Ext.create('Ext.button.Button', {
                text: '重载',
                iconCls: 'x-fa fa-sync',
                ui: 'default-toolbar',
                handler: function () {
                    LoadBoards(false);
                }
            }),
            bindBtn = Ext.create('Ext.button.Button', {
                text: '任命',
                iconCls: 'x-fa fa-user-plus',
                ui: 'default-toolbar',
                handler: bindManager
            });
        //#endregion

        //#region 联动
        m_grid.on('selectionchange', function (selModel, selected) {
            var board = selected[0];

            LoadManagers(board && board.get('id'));
        });

        // 编辑"上级版块"前重建候选，排除自身与其子孙
        // beforeedit 的签名是 (editor, context)，context 是 Ext.grid.CellContext，列在 context.column 上
        m_grid.on('beforeedit', function (editor, context) {
            if (context.column.dataIndex === 'parentId') {
                parentCombo.getStore().loadData(parentOptions(context.record.get('id')), false);
            }
        });

        b_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'unbind') {
                unbindManager(record);
            }
        });
        //#endregion

        // 按钮声明在主表之后，工具条只能在这里补挂
        m_grid.addDocked({
            xtype: 'toolbar',
            dock: 'top',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [addBtn, saveBtn, deleteBtn, reloadBtn]
        });

        me.items = [m_grid, {
            xtype: 'panel',
            region: 'south',
            height: 260,
            minHeight: 140,
            split: true,
            cls: 'hui-grid-card',
            border: false,
            layout: 'fit',
            items: [b_grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                padding: '4 6',
                items: [Manager_User, bindBtn]
            }]
        }];

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!boards.length) {
                LoadBoards(false);
            }
            Hui.util.UserNames.fillCombo(Manager_User);
        }, me, { single: true });
    }
});
