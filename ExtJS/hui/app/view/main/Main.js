Ext.define('Hui.view.main.Main', {
    extend: 'Ext.panel.Panel',
    xtype: 'app-main',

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
            orgName: ''
        }
    },

    initComponent: function () {
        this.callParent(arguments);
        this.getViewModel().set({
            account: Hui.util.Session.getAccount() || '',
            orgName: Hui.util.Session.getOrgName() || ''
        });
    },

    listeners: {
        afterrender: 'onAfterRender'
    },

    layout: {
        type: 'border',
        pack: 'start'
    },

    items: [{
        region: 'north',
        xtype: 'toolbar',
        ui: 'header',
        items: [{
            xtype: 'tbtext',
            bind: {
                text: '{appTitle}'
            }
        }, '->', {
            xtype: 'tbtext',
            cls: 'hui-topbar-org',
            bind: {
                text: '{orgName}'
            }
        }, {
            xtype: 'tbtext',
            bind: {
                text: '{account}'
            }
        }, {
            xtype: 'tbtext',
            cls: 'hui-logout-link',
            text: '退出',
            listeners: {
                element: 'el',
                click: function () {
                    // Core 暂无登出/撤销接口，退出仅清本地会话
                    Hui.util.Session.clear();
                    Hui.getApplication().showLogin();
                }
            }
        }]
    }, {
        region: 'west',
        xtype: 'container',
        layout: 'card',
        width: 208,
        split: true,
        collapsible: false,
        items: [{
            xtype: 'treepanel',
            reference: 'menuTree',
            title: '导航菜单',
            rootVisible: false,
            useArrows: true,
            lines: false,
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
                xtype: 'hui-treeexpandbar',
                dock: 'top',
                ui: 'transparent',
                padding: '4 4 0',
                extraItems: [{
                    xtype: 'hui-cleartext',
                    flex: 1,
                    emptyText: '筛选菜单',
                    margin: '0 0 0 8',
                    listeners: {
                        buffer: 300,
                        change: 'onMenuFilter'
                    }
                }]
            }],
            listeners: {
                itemclick: 'onMenuItemClick'
            },
            tools: [{
                type: 'refresh',
                tooltip: '刷新菜单',
                callback: 'onRefreshMenu'
            }]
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
        border: false,
        activeTab: 0,
        minTabWidth: 100,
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
            bodyPadding: 24,
            html: 'Hui 企业后台骨架 · 请从左侧菜单打开页面'
        }]
    }]
});
