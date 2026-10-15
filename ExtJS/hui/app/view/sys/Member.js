/**
 * 会员治理：Core 的 `admin/members` 列表是 join 出来的（账号/昵称/等级/账户），
 * 写端点只有设超管、取消超管、资产调整、经验调整四件，全部返回 Task（200 空 body）。
 * 没有"编辑会员资料"这类端点，所以列表只读，动作全部走弹窗。
 */
Ext.define('Hui.view.sys.Member', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-member',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.form.field.Date',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    initComponent: function () {
        var me = this;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '账号 / 登录名 / 昵称',
                selectOnFocus: true
            }),
            S_Level = Ext.create('Ext.form.field.ComboBox', {
                width: 120,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{ value: '', text: '全部等级' }, { value: 'normal', text: '普通' }, { value: 'super', text: '超级会员' }]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                level: S_Level.getValue() || ''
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
        // 服务端分页只认 pageIndex/pageSize，不支持客户端排序，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['userId', 'account', 'nickname', 'level', 'isSuper', 'superExpiresAt',
                'totalCheckinCount', 'continuousCheckinDays', 'lastCheckinDate',
                'experience', 'growthLevel', 'balance', 'points'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/members'),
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

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            store: m_store,
            viewConfig: {
                deferEmptyText: false,
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '账号',
                dataIndex: 'account',
                width: 130
            }, {
                text: '昵称',
                dataIndex: 'nickname',
                width: 120,
                renderer: Hui.util.GridCrud.qtipOf(function (value) {
                    return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
                })
            }, {
                text: '等级',
                dataIndex: 'isSuper',
                width: 90,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value ? 'hui-tag-ok">超级' : 'hui-tag-off">普通') + '</span>';
                }
            }, {
                text: '超级到期',
                dataIndex: 'superExpiresAt',
                width: 150,
                renderer: function (value, meta, record) {
                    return record.get('isSuper') ? dateText(value) : '—';
                }
            }, {
                text: '成长',
                dataIndex: 'growthLevel',
                width: 96,
                renderer: function (value, meta, record) {
                    return 'Lv ' + value + ' · ' + record.get('experience');
                }
            }, {
                xtype: 'numbercolumn',
                text: '余额',
                dataIndex: 'balance',
                width: 110,
                align: 'right',
                format: '0.00'
            }, {
                xtype: 'numbercolumn',
                text: '积分',
                dataIndex: 'points',
                width: 90,
                align: 'right',
                format: '0'
            }, {
                text: '签到',
                dataIndex: 'totalCheckinCount',
                width: 150,
                renderer: function (value, meta, record) {
                    return '累计 ' + value + ' · 连 ' + record.get('continuousCheckinDays') +
                        ' 天 · 最近 ' + (record.get('lastCheckinDate') || '—');
                }
            }, {
                text: '操作',
                width: 200,
                menuDisabled: true,
                renderer: function (value, meta, record) {
                    var links = [record.get('isSuper')
                        ? '<a class="hui-link" data-act="unsuper">取消超级</a>'
                        : '<a class="hui-link" data-act="super">设为超级</a>'];

                    links.push('<a class="hui-link" data-act="asset">资产</a>');
                    links.push('<a class="hui-link" data-act="growth">经验</a>');
                    return links.join('<span class="hui-col-sep">|</span>');
                }
            }],
            bbar: { xtype: 'hui-paging' }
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
            S_Level.reset();
            Search();
        }

        // 四个写端点都是 Task（200 空 body），成功判据只看状态码，返回体没有内容
        function post(url, data, doneText) {
            Hui.util.Api.request({ url: url, method: 'POST', data: data }).then(function () {
                Ext.toast(doneText);
                ReloadGrid();
            }).catch(function (error) {
                Ext.toast(error.title || '操作失败 (' + error.status + ')');
            });
        }

        function openSuperDialog(record) {
            var form = Ext.create({
                xtype: 'form',
                bodyPadding: 16,
                defaults: { anchor: '100%', labelWidth: 84, msgTarget: 'under' },
                items: [{
                    xtype: 'displayfield',
                    value: '账号：' + Ext.String.htmlEncode(record.get('account'))
                }, {
                    xtype: 'datefield',
                    name: 'expiresAt',
                    fieldLabel: '到期时间',
                    format: 'Y-m-d',
                    emptyText: '留空表示不设置到期时间'
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '设为超级会员',
                width: 420,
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
                    text: '确定',
                    handler: function (button) {
                        var basic = form.getForm(),
                            picked = basic.findField('expiresAt').getValue();

                        if (!basic.isValid()) {
                            return;
                        }
                        button.setDisabled(true).setText('提交中...');
                        Hui.util.Api.request({
                            url: 'admin/members/super',
                            method: 'PUT',
                            data: {
                                userId: record.get('userId'),
                                // Core 要求到期时间晚于当前时间，日期按当天零点传会被判过期，这里补到当日末尾
                                expiresAt: picked ? new Date(picked.getTime() + 86399999).toISOString() : null
                            }
                        }).then(function () {
                            Ext.toast('已设为超级会员');
                            win.close();
                            ReloadGrid();
                        }).catch(function (error) {
                            button.setDisabled(false).setText('确定');
                            Ext.toast(error.title || '操作失败 (' + error.status + ')');
                        });
                    }
                }]
            });

            win.show();
        }

        function cancelSuper(record) {
            Ext.Msg.confirm('取消超级会员',
                '确定取消「' + Ext.String.htmlEncode(record.get('account')) + '」的超级会员身份？',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/members/super/' + record.get('userId'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已取消超级会员');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '操作失败 (' + error.status + ')');
                    });
                });
        }

        function openAssetDialog(record) {
            var form = Ext.create({
                xtype: 'form',
                bodyPadding: 16,
                defaults: { anchor: '100%', labelWidth: 84, msgTarget: 'under' },
                items: [{
                    xtype: 'displayfield',
                    value: '当前余额 ' + record.get('balance') + ' · 积分 ' + record.get('points')
                }, {
                    xtype: 'radiogroup',
                    columns: 2,
                    items: [
                        { boxLabel: '余额', name: 'assetType', inputValue: 'BALANCE', checked: true },
                        { boxLabel: '积分', name: 'assetType', inputValue: 'POINTS' }
                    ]
                }, {
                    xtype: 'numberfield',
                    name: 'amount',
                    fieldLabel: '调整数量',
                    allowBlank: false,
                    blankText: '请输入调整数量',
                    decimalPrecision: 2,
                    emptyText: '正数增加，负数扣减，不能为 0'
                }, {
                    xtype: 'textfield',
                    name: 'remark',
                    fieldLabel: '备注'
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '资产调整 · ' + record.get('account'),
                width: 420,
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
                    text: '确定',
                    handler: function (button) {
                        var basic = form.getForm(), values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        win.close();
                        post('admin/members/' + record.get('userId') + '/account/adjust', {
                            assetType: values.assetType,
                            amount: Number(values.amount),
                            remark: (values.remark || '').trim() || null
                        }, '资产已调整');
                    }
                }]
            });

            win.show();
        }

        function openGrowthDialog(record) {
            var form = Ext.create({
                xtype: 'form',
                bodyPadding: 16,
                defaults: { anchor: '100%', labelWidth: 84, msgTarget: 'under' },
                items: [{
                    xtype: 'displayfield',
                    value: '当前经验 ' + record.get('experience') + ' · 成长等级 Lv ' + record.get('growthLevel')
                }, {
                    xtype: 'numberfield',
                    name: 'deltaExperience',
                    fieldLabel: '经验增减',
                    allowBlank: false,
                    blankText: '请输入经验变化量',
                    decimalPrecision: 0,
                    emptyText: '正数增加，负数扣减，不能为 0'
                }, {
                    xtype: 'textfield',
                    name: 'remark',
                    fieldLabel: '备注'
                }]
            });

            var win = Ext.create('Ext.window.Window', {
                title: '经验调整 · ' + record.get('account'),
                width: 420,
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
                    text: '确定',
                    handler: function () {
                        var basic = form.getForm(), values;

                        if (!basic.isValid()) {
                            return;
                        }
                        values = basic.getValues();
                        win.close();
                        post('admin/members/' + record.get('userId') + '/growth/adjust', {
                            deltaExperience: Number(values.deltaExperience),
                            remark: (values.remark || '').trim() || null
                        }, '经验已调整');
                    }
                }]
            });

            win.show();
        }

        // 操作列是文字链接，按 data-act 分派（actioncolumn 在本版本不渲染纯文字项）
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            switch (target.getAttribute('data-act')) {
                case 'super':
                    openSuperDialog(record);
                    break;
                case 'unsuper':
                    cancelSuper(record);
                    break;
                case 'asset':
                    openAssetDialog(record);
                    break;
                case 'growth':
                    openGrowthDialog(record);
                    break;
            }
        });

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
            });
        //#endregion

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_Level, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid]
        }];

        me.callParent(arguments);
    }
});
