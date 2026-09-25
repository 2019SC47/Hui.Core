Ext.define('Hui.view.sys.User', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-user',

    requires: [
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Hui.view.sys.UserController',
        'Ext.grid.column.Action'
    ],

    controller: 'sysUser',

    // store / proxy 的字面量 listeners 不会按方法名解析到 ViewController，必须显式挂 scope；
    // 且 Ext 7 的 exception 事件只由 proxy 抛出，Store 上没有
    initComponent: function () {
        var me = this,
            controller = me.getController(),
            store;

        me.callParent(arguments);

        store = me.lookupReference('userGrid').getStore();
        store.on({
            scope: controller,
            load: 'onLoad'
        });
        store.getProxy().on({
            scope: controller,
            exception: 'onLoadException'
        });
    },

    viewModel: {
        data: {
            loadErrorHtml: ''
        }
    },

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    items: [{
        xtype: 'component',
        cls: 'hui-page-head',
        html: '<div class="hui-page-title">用户管理</div>' +
            '<div class="hui-page-desc">平台账号台账；停用后的账号无法登录，删除不可恢复。</div>'
    }, {
        xtype: 'form',
        reference: 'queryForm',
        cls: 'hui-query-bar',
        border: false,
        bodyPadding: 0,
        layout: {
            type: 'hbox',
            align: 'middle'
        },
        defaults: {
            margin: '0 8 0 0',
            labelWidth: 0,
            hideLabel: true
        },
        items: [{
            xtype: 'hui-cleartext',
            name: 'keyword',
            width: 220,
            emptyText: '账号 / 登录名 / 姓名'
        }, {
            xtype: 'combobox',
            name: 'state',
            width: 110,
            editable: false,
            queryMode: 'local',
            displayField: 'text',
            valueField: 'value',
            store: {
                fields: ['value', 'text'],
                data: [{value: '', text: '全部状态'}, {value: 1, text: '启用'}, {value: 0, text: '停用'}]
            },
            value: ''
        }, {
            xtype: 'button',
            text: '查询',
            cls: 'hui-btn-primary',
            handler: 'onSearch'
        }, {
            xtype: 'button',
            text: '重置',
            handler: 'onReset'
        }, {
            // 查询区内不能用工具栏的 '->' 快捷串，用 flex 占位组件把"新增"推到右侧
            xtype: 'container',
            flex: 1
        }, {
            xtype: 'button',
            text: '新增用户',
            iconCls: 'x-fa fa-plus',
            handler: 'onAdd'
        }]
    }, {
        xtype: 'component',
        reference: 'loadError',
        cls: 'hui-load-error',
        hidden: true,
        bind: { html: '{loadErrorHtml}' },
        listeners: {
            element: 'el',
            click: 'onRetryClick'
        }
    }, {
        xtype: 'gridpanel',
        reference: 'userGrid',
        flex: 1,
        margin: '0 0 0',
        border: false,
        sortableColumns: false,
        scrollable: true,
        viewConfig: {
            emptyText: '填写条件后点"查询"加载数据',
            stripeRows: true
        },
        store: {
            pageSize: 20,
            fields: ['id', 'account', 'loginName', 'name', 'state', 'lastLoginAt', 'remark'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/users'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {
                    type: 'json',
                    rootProperty: 'items',
                    totalProperty: 'totalCount'
                }
            }
        },
        columns: [{
            text: '账号',
            dataIndex: 'account',
            width: 150
        }, {
            text: '姓名',
            dataIndex: 'name',
            width: 130
        }, {
            text: '登录名',
            dataIndex: 'loginName',
            width: 130
        }, {
            text: '状态',
            dataIndex: 'state',
            width: 90,
            renderer: function (value) {
                return '<span class="hui-tag ' + (value === 1 ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
            }
        }, {
            text: '最后登录',
            dataIndex: 'lastLoginAt',
            width: 160,
            renderer: function (value) {
                return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
            }
        }, {
            text: '备注',
            dataIndex: 'remark',
            flex: 1,
            tooltip: 'remark'
        }, {
            xtype: 'actioncolumn',
            text: '操作',
            width: 96,
            align: 'center',
            items: [{
                iconCls: 'x-fa fa-pen',
                tooltip: '编辑',
                handler: 'onEdit'
            }, {
                iconCls: 'x-fa fa-trash',
                tooltip: '删除',
                handler: 'onDelete'
            }]
        }],
        dockedItems: [{
            xtype: 'hui-paging',
            dock: 'bottom'
        }]
    }]
});
