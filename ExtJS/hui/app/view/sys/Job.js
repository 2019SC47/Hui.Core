/**
 * 定时任务：Core 的 admin/jobs 是服务端分页（keyword/enabled），保存一次一条，另有 `POST {id}/run` 立即执行；
 * 执行记录走 admin/jobs/logs（jobId/success）。
 * 页面搭法照本项目 `sys/Dict.js` 的主从两表：上方任务（行内编辑 + 勾选删除），下方该任务的执行日志。
 * 注意路由前缀是 admin/jobs，不在 admin/system 下（Core 的 Job 模块自带控制器）。
 */
Ext.define('Hui.view.sys.Job', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-job',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.util.GridCrud'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this,
            requiredMark = ' <span class="hui-required">*</span>',
            // Core 只接受继承 ScheduledJobBase 的类型全名，运行类候选由后端校验，这里给常用值兜底
            jobClasses = [
                'Hui.Core.Job.Jobs.CleanupLoginLogJob',
                'Hui.Core.Job.Jobs.RefreshRecommendCacheJob',
                'Hui.Core.Job.Jobs.ArchiveOperationLogJob'
            ],
            currentJob = null;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 220,
                emptyText: '任务编码 / 名称 / 运行类',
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
                    data: [{ value: '', text: '全部状态' }, { value: 'true', text: '已启用' }, { value: 'false', text: '已停用' }]
                },
                value: ''
            }),
            S_LogFailed = Ext.create('Ext.form.field.Checkbox', {
                boxLabel: '只看失败',
                hideLabel: true
            });
        //#endregion

        //#region 主表：任务定义
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'code', 'name', 'jobClass', 'cron', 'args', 'enabled', 'lastRunAt', 'nextRunAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/jobs'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: { type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount' }
            },
            listeners: {
                beforeload: function (store) {
                    Ext.apply(store.proxy.extraParams, {
                        keyword: (S_Keyword.getValue() || '').trim(),
                        enabled: S_Enabled.getValue() || ''
                    });
                }
            }
        });

        var classCombo = Ext.create('Ext.form.field.ComboBox', {
            editable: true,
            anyMatch: true,
            forceSelection: false,
            queryMode: 'local',
            displayField: 'value',
            valueField: 'value',
            store: { fields: ['value'], data: Ext.Array.map(jobClasses, function (item) { return { value: item }; }) }
        });

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            store: m_store,
            selModel: {
                selType: 'rowmodel',
                mode: 'SINGLE',
                allowDeselect: true,
                ignoreRightMouseSelection: true
            },
            plugins: [
                { ptype: 'pLayout', layoutKey: 'm_grid' },
                { ptype: 'cellediting', clicksToEdit: 1 }
            ],
            viewConfig: {
                deferEmptyText: false,
                emptyText: '点"新增"加一行，单击单元格直接改，改完点"保存"；选中一行看下方执行记录',
                enableTextSelection: true
            },
            columns: [{
                text: '任务编码' + requiredMark,
                dataIndex: 'code',
                width: 180,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '任务编码必填', selectOnFocus: true }
            }, {
                text: '任务名称' + requiredMark,
                dataIndex: 'name',
                renderer: Hui.util.GridCrud.qtip,
                width: 160,
                editor: { xtype: 'textfield', allowBlank: false, blankText: '任务名称必填', selectOnFocus: true }
            }, {
                text: '运行类' + requiredMark,
                dataIndex: 'jobClass',
                width: 280,
                editor: classCombo,
                renderer: function (value) {
                    return '<span class="hui-cell-sub">' + Ext.String.htmlEncode(value || '') + '</span>';
                }
            }, {
                text: 'Cron' + requiredMark,
                dataIndex: 'cron',
                width: 140,
                editor: { xtype: 'textfield', allowBlank: false, blankText: 'Cron 必填', emptyText: '0 30 3 * * ?', selectOnFocus: true }
            }, {
                text: '参数',
                dataIndex: 'args',
                width: 160,
                editor: { xtype: 'textfield', selectOnFocus: true },
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                })
            }, {
                xtype: 'checkcolumn',
                text: '启用',
                dataIndex: 'enabled',
                width: 56,
                align: 'center'
            }, {
                text: '上次执行',
                dataIndex: 'lastRunAt',
                width: 150,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i:s') : '—';
                }
            }, {
                text: '下次执行',
                dataIndex: 'nextRunAt',
                width: 150,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i:s') : '<span class="hui-cell-sub">未排期</span>';
                }
            }, {
                text: '',
                flex: 1,
                menuDisabled: true,
                sortable: false,
                draggable: false,
                resizable: false
            }, {
                text: '操作', width: 84, menuDisabled: true,
                renderer: function (value, meta, record) {
                    return record.get('enabled')
                        ? '<a class="hui-link" data-act="run">立即执行</a>'
                        : '<span class="hui-cell-sub">已停用</span>';
                }
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-query-bar',
                margin: 0,
                padding: '4 6',
                items: [S_Keyword, S_Enabled, ' ', Ext.create('Ext.button.Button', {
                    text: '搜索',
                    iconCls: 'x-fa fa-search',
                    ui: 'default-toolbar',
                    handler: Search
                }), Ext.create('Ext.button.Button', {
                    text: '重置',
                    iconCls: 'x-fa fa-undo',
                    ui: 'default-toolbar',
                    handler: Reset
                }), '->', Ext.create('Ext.button.Button', {
                    text: '新增',
                    iconCls: 'x-fa fa-plus',
                    ui: 'default-toolbar',
                    handler: addRow
                }), Ext.create('Ext.button.Button', {
                    text: '保存',
                    iconCls: 'x-fa fa-floppy-disk',
                    ui: 'default-toolbar',
                    handler: function (button) {
                        saveRows(button);
                    }
                }), Ext.create('Ext.button.Button', {
                    text: '删除',
                    iconCls: 'x-fa fa-trash',
                    ui: 'default-toolbar',
                    handler: deleteRows
                }), Ext.create('Ext.button.Button', {
                    text: '重载',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: ReloadGrid
                })]
            }]
        });
        //#endregion

        //#region 子表：执行记录
        var s_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'jobId', 'fireId', 'startedAt', 'finishedAt', 'durationMs', 'success', 'message'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/jobs/logs'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                extraParams: { jobId: '' },
                reader: { type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount' }
            },
            listeners: {
                beforeload: function (store) {
                    store.proxy.extraParams.success = S_LogFailed.getValue() === true ? 'false' : '';
                },
                load: function (store, records, successful, operation) {
                    if (!successful) {
                        Ext.toast(Hui.util.Api.buildError(operation).title || '执行记录加载失败');
                    }
                }
            }
        });

        var s_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            height: 240,
            margin: '6 0 0 0',
            sortableColumns: false,
            store: s_store,
            plugins: [{ ptype: 'pLayout', layoutKey: 's_grid' }],
            viewConfig: {
                deferEmptyText: false,
                emptyText: '选中上方一个任务看它的执行记录',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '开始',
                dataIndex: 'startedAt',
                width: 158,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i:s') : '—';
                }
            }, {
                text: '结束',
                dataIndex: 'finishedAt',
                width: 158,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i:s') : '<span class="hui-cell-sub">进行中</span>';
                }
            }, {
                text: '耗时',
                dataIndex: 'durationMs',
                width: 84,
                align: 'right',
                renderer: function (value) {
                    return (value === null || value === undefined ? '—' : value + ' ms');
                }
            }, {
                text: '结果',
                dataIndex: 'success',
                width: 76,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">成功' : 'hui-tag-off">失败') + '</span>';
                }
            }, {
                text: '触发号',
                dataIndex: 'fireId',
                width: 150,
                renderer: function (value) {
                    return '<span class="hui-cell-sub">' + Ext.String.htmlEncode(value || '') + '</span>';
                }
            }, {
                text: '消息',
                dataIndex: 'message',
                flex: 1,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                })
            }],
            bbar: { xtype: 'hui-paging' },
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: [{
                    xtype: 'component',
                    cls: 'hui-page-desc',
                    style: 'padding: 4px 6px 0',
                    html: '执行记录',
                    margin: '0 6 0 0'
                }, S_LogFailed, '->', Ext.create('Ext.button.Button', {
                    text: '重载',
                    iconCls: 'x-fa fa-sync',
                    ui: 'default-toolbar',
                    handler: function () {
                        LoadLogs(currentJob && currentJob.id);
                    }
                })]
            }]
        });
        //#endregion

        //#region 各种方法
        function Reset() {
            S_Keyword.reset();
            S_Enabled.reset();
            Search();
        }

        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function addRow() {
            Hui.util.GridCrud.insertRow(m_grid, {
                code: '',
                name: '',
                jobClass: '',
                cron: '',
                args: null,
                enabled: true,
                lastRunAt: null,
                nextRunAt: null
            });
        }

        function buildPayload(record) {
            return {
                id: Hui.util.GridCrud.idOf(record),
                code: (record.get('code') || '').trim(),
                name: (record.get('name') || '').trim(),
                jobClass: (record.get('jobClass') || '').trim(),
                cron: (record.get('cron') || '').trim(),
                args: (record.get('args') || '').trim() || null,
                enabled: record.get('enabled') !== false
            };
        }

        function saveRows(button) {
            Hui.util.GridCrud.saveRows({
                grid: m_grid,
                url: 'admin/jobs/save',
                label: '任务',
                button: button,
                reload: ReloadGrid,
                buildPayload: buildPayload,
                validate: function (payload) {
                    if (!payload.code || !payload.name || !payload.jobClass) {
                        return '「' + (payload.name || payload.code || '新行') + '」编码、名称、运行类必填，已跳过';
                    }
                    if (!payload.cron) {
                        return '「' + payload.name + '」Cron 必填，已跳过';
                    }
                    return null;
                }
            });
        }

        function deleteRows() {
            Hui.util.GridCrud.deleteRows({
                grid: m_grid,
                url: 'admin/jobs',
                label: '任务',
                title: '删除任务',
                prompt: '先选中要删除的任务',
                idField: 'id',
                confirmText: function (records) {
                    return '确定删除选中的 ' + records.length + ' 个任务？执行记录会留在日志表里。';
                },
                reload: ReloadGrid
            });
        }

        function LoadLogs(jobId) {
            if (!jobId) {
                s_store.removeAll();
                return Ext.Promise.resolve();
            }
            s_store.proxy.extraParams.jobId = jobId;
            return s_store.loadPage(1);
        }

        function runJob(record) {
            Hui.util.Api.request({
                url: 'admin/jobs/' + record.get('id') + '/run',
                method: 'POST'
            }).then(function () {
                Ext.toast('已触发「' + record.get('name') + '」');
                ReloadGrid();
                if (currentJob && currentJob.id === record.get('id')) {
                    LoadLogs(record.get('id'));
                }
            }).catch(function (error) {
                Ext.toast(error.title || '触发失败 (' + error.status + ')');
            });
        }

        // 操作列是文字链接，按 data-act 分派（actioncolumn 在本版本不渲染纯文字项）
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (target && target.getAttribute('data-act') === 'run') {
                runJob(record);
            }
        });

        // 主子表关联：选中任务才拉执行记录，未保存的新行不参与联动
        m_grid.on('selectionchange', function (selModel, selected) {
            var record = selected && selected[0],
                id = record ? Hui.util.GridCrud.idOf(record) : null;

            currentJob = id ? { id: id, name: record.get('name') } : null;
            LoadLogs(id);
        });
        //#endregion

        me.items = [
            { xtype: 'panel', border: false, flex: 1, layout: 'fit', cls: 'hui-grid-card', items: [m_grid] },
            { xtype: 'panel', border: false, height: 288, layout: 'fit', cls: 'hui-grid-card', items: [s_grid] }
        ];

        me.callParent(arguments);

        me.on('afterRender', function () {
            if (!m_store.getCount()) {
                Search();
            }
        });
    }
});
