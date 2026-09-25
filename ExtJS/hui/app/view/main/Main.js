Ext.define('Hui.view.main.Main', {
    extend: 'Ext.panel.Panel',
    xtype: 'app-main',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.Session',
        'Hui.view.main.MainController',
        'Ext.tree.Panel',
        'Ext.ux.TabCloseMenu'
    ],

    controller: 'main',

    viewModel: {
        data: {
            appTitle: window.AppConfig.appTitle,
            account: '',
            orgName: '',
            orgChip: '',
            userChip: '',
            crumbHtml: ''
        }
    },

    initComponent: function () {
        var account = Hui.util.Session.getAccount() || '',
            orgName = Hui.util.Session.getOrgName() || '';

        this.callParent(arguments);

        this.getViewModel().set({
            account: account,
            orgName: orgName,
            orgChip: orgName ? Ext.String.htmlEncode(orgName) : '',
            userChip: account ? '<span class="hui-avatar">' +
                Ext.String.htmlEncode(account.charAt(0)) + '</span>' +
                Ext.String.htmlEncode(account) : '',
            crumbHtml: '首页'
        });
    },

    listeners: {
        afterrender: 'onAfterRender'
    },

    cls: 'hui-app-bg',

    layout: {
        type: 'border',
        pack: 'start'
    },

    items: [{
        region: 'north',
        xtype: 'toolbar',
        cls: 'hui-topbar',
        height: 48,
        padding: '0 10',
        items: [{
            xtype: 'component',
            cls: 'hui-topbar-brand',
            html: '<i>H</i><span class="hui-topbar-name">' +
                Ext.String.htmlEncode(window.AppConfig.appTitle) + '</span>'
        }, {
            xtype: 'component',
            reference: 'crumb',
            cls: 'hui-crumb',
            margin: '0 0 0 18',
            bind: {
                html: '{crumbHtml}'
            }
        }, '->', {
            xtype: 'component',
            cls: 'hui-topbar-org',
            margin: '0 16 0 0',
            bind: {
                html: '{orgChip}'
            }
        }, {
            xtype: 'component',
            cls: 'hui-topbar-user',
            margin: '0 12 0 0',
            bind: {
                html: '{userChip}'
            }
        }, {
            xtype: 'button',
            cls: 'hui-topbar-tool',
            ui: 'plain',
            iconCls: 'x-fa fa-palette',
            margin: '0 10 0 0',
            tooltip: '主题',
            handler: 'onThemeMenu'
        }, {
            xtype: 'tbtext',
            cls: 'hui-logout-link',
            margin: '0 0 0 4',
            text: '退出',
            handler: 'onLogout'
        }]
    }, {
        region: 'west',
        xtype: 'panel',
        layout: 'card',
        title: '导航菜单',
        width: 185,
        minWidth: 175,
        maxWidth: 220,
        split: true,
        collapsible: true,
        tools: [{
            type: 'minus',
            tooltip: '全部折叠',
            callback: 'onCollapseMenuAll'
        }, {
            type: 'plus',
            tooltip: '全部展开',
            callback: 'onExpandMenuAll'
        }, {
            type: 'refresh',
            tooltip: '刷新菜单',
            callback: 'onRefreshMenu'
        }],
        items: [{
            xtype: 'treepanel',
            reference: 'menuTree',
            rootVisible: false,
            useArrows: false,
            scrollable: 'y',
            border: false,
            store: {
                type: 'tree',
                root: { expanded: true, children: [] }
            },
            columns: [{
                xtype: 'treecolumn',
                dataIndex: 'text',
                flex: 1
            }],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                cls: 'hui-menu-filterbar',
                margin: '1 0 0',
                padding: '3 4 2',
                items: [{
                    xtype: 'hui-cleartext',
                    cls: 'hui-menu-filter',
                    flex: 1,
                    emptyText: '筛选菜单',
                    listeners: {
                        buffer: 300,
                        change: 'onMenuFilter'
                    }
                }]
            }],
            listeners: {
                itemclick: 'onMenuItemClick'
            }
        }, {
            xtype: 'panel',
            reference: 'menuState',
            header: false,
            bodyPadding: 24,
            layout: {
                type: 'vbox',
                align: 'center',
                pack: 'center'
            },
            items: [{
                xtype: 'component',
                reference: 'menuStateText',
                cls: 'hui-state-text'
            }, {
                xtype: 'button',
                reference: 'menuStateRetry',
                text: '重试',
                margin: '16 0 0',
                handler: 'onRefreshMenu'
            }]
        }]
    }, {
        region: 'center',
        xtype: 'tabpanel',
        reference: 'maintab',
        deferredRender: false,
        resizeTabs: true,
        minTabWidth: 100,
        enableTabScroll: true,
        layoutOnTabChange: true,
        border: false,
        bodyBorder: false,
        plain: true,
        margin: 0,
        padding: 0,
        bodyPadding: 0,
        activeTab: 0,
        plugins: {
            ptype: 'tabclosemenu',
            closeTabText: '关闭当前',
            closeOtherTabsText: '关闭其他',
            closeAllTabsText: '关闭全部'
        },
        listeners: {
            tabchange: 'onTabChange'
        },
        items: [{
            itemId: 'homeTab',
            title: '首页',
            iconCls: 'x-fa fa-home',
            closable: false,
            menuRoute: 'home',
            menuName: '首页',
            bodyPadding: 0,
            layout: {
                type: 'vbox',
                align: 'stretch'
            },
            defaults: {
                xtype: 'component'
            },
            items: [{
                cls: 'hui-page-head',
                html: '<div class="hui-page-title">首页</div>' +
                    '<div class="hui-page-desc">从左侧菜单打开业务页面；刷新浏览器会回到上次打开的页面。</div>'
            }, {
                xtype: 'container',
                cls: 'hui-dl',
                margin: '20 20 0',
                layout: {
                    type: 'vbox',
                    align: 'start'
                },
                defaults: {
                    xtype: 'component',
                    cls: 'hui-dl-row'
                },
                items: [{
                    bind: { html: '<span class="hui-dl-label">登录账号</span><span class="hui-dl-value">{account}</span>' }
                }, {
                    bind: { html: '<span class="hui-dl-label">所属组织</span><span class="hui-dl-value">{orgName}</span>' }
                }, {
                    html: '<span class="hui-dl-label">接口模式</span><span class="hui-dl-value">' +
                        Ext.String.htmlEncode(window.AppConfig.auth.mode) + ' · systemCode=' +
                        Ext.String.htmlEncode(window.AppConfig.auth.systemCode) + '</span>'
                }]
            }]
        }]
    }]
});
