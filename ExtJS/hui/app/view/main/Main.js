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
        'Hui.view.workflow.Todo',
        'Ext.tree.Panel',
        'Ext.ux.TabCloseMenu'
    ],

    controller: 'main',

    viewModel: {
        data: {
            appTitle: window.AppConfig.appTitle,
            account: '',
            name: '',
            avatar: '',
            orgName: '',
            businessName: '',
            crumbHtml: ''
        },

        // 顶栏的组织与业务系统标签：切换入口统一放在旁边的齿轮菜单里
        formulas: {
            orgChip: function (get) {
                var orgName = get('orgName');

                return orgName ? Ext.String.htmlEncode(orgName) : '';
            },

            businessChip: function (get) {
                var name = get('businessName');

                return name ? Ext.String.htmlEncode(name) : '';
            },

            // 头像优先用 auth/me 的 avatar（Core 给的是相对路径），为空时回落到 iconfont 人形图标；
            // 姓名同理，Core 的 name 是 Nickname ?? Name ?? account，取不到才用本地登录输入的账号
            userChip: function (get) {
                var account = get('account'),
                    avatar = get('avatar');

                if (!account) {
                    return '';
                }

                return '<span class="hui-avatar">' + (avatar
                        ? '<img src="' + Ext.String.htmlEncode(avatar) + '" alt="">'
                        : '<i class="iconfont icon-yonghu"></i>') + '</span>' +
                    Ext.String.htmlEncode(get('name') || account);
            }
        }
    },

    initComponent: function () {
        var orgName = Hui.util.Session.getOrgName() || '',
            business = Hui.util.Session.getBusinessSystemInfo();

        this.callParent(arguments);

        this.getViewModel().set({
            account: Hui.util.Session.getAccount() || '',
            name: Hui.util.Session.getName() || '',
            avatar: Hui.util.Session.getAvatar() || '',
            orgName: orgName,
            businessName: business ? business.name : '',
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
            html: '<i>' + Ext.String.htmlEncode(window.AppConfig.appTitle.charAt(0)) +
                '</i><span class="hui-topbar-name">' +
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
            // 当前业务系统标签；切换入口放在后面的齿轮菜单
            xtype: 'component',
            cls: 'hui-topbar-org',
            margin: '0 16 0 0',
            bind: {
                html: '{businessChip}'
            }
        }, {
            // 照 ERP_A 顶栏的形态：组织名是标签，切换动作挂在齿轮的原生下拉菜单上
            xtype: 'component',
            cls: 'hui-topbar-org',
            margin: '0 10 0 0',
            bind: {
                html: '{orgChip}'
            }
        }, {
            xtype: 'button',
        }, {
            xtype: 'button',
            iconCls: 'x-fa fa-cog',
            cls: 'hui-context-button',
            ui: 'default-toolbar',
            width: 44,
            height: 30,
            margin: '0 12 0 0',
            tooltip: '平台与组织',
            ariaLabel: '切换平台与组织',
            menu: [{
                text: '切换平台',
                menu: { items: [] },
                listeners: {
                    expand: 'onBusinessSystemMenuExpand'
                }
            }, {
                text: '切换组织',
                menu: { items: [] },
                listeners: {
                    expand: 'onOrgMenuExpand'
                }
            }]
        }, {
            xtype: 'button',
            reference: 'workItemButton',
            iconCls: 'x-fa fa-inbox',
            text: '我的待办',
            ui: 'default-toolbar',
            height: 30,
            margin: '0 8 0 0',
            handler: 'onOpenWorkItems'
        }, {
            xtype: 'component',
            cls: 'hui-topbar-user',
            margin: '0 12 0 0',
            bind: {
                html: '{userChip}'
            }
        }, {
            xtype: 'tbtext',
            cls: 'hui-logout-link',
            margin: '0 0 0 4',
            text: '退出',
            listeners: {
                element: 'el',
                click: 'onLogout'
            }
        }]
    }, {
        region: 'west',
        xtype: 'panel',
        cls: 'hui-navigation',
        layout: 'card',
        title: '导航菜单',
        width: 204,
        minWidth: 180,
        maxWidth: 260,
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
            cls: 'hui-menu-tree',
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
        cls: 'hui-workspace',
        reference: 'maintab',
        deferredRender: false,
        resizeTabs: true,
        // 页签按标题宽度排，不再钉死：Ext.tab.Tab 会把这里的值再加 25（有图标时），
        // 100 实际变成 100+25，两个字的"询价"和一个字的长标题都一样宽，卡里全是空白。
        minTabWidth: 40,
        enableTabScroll: true,
        layoutOnTabChange: true,
        border: false,
        bodyBorder: false,
        plain: true,
        margin: 0,
        padding: 0,
        bodyPadding: 0,
        // 首页由 MainController 按当前业务系统的 homeMenuCode 解析出来再挂进来：
        // 固定一张"框架信息页"冒充所有业务系统的首页，等于每个域进来都先看到开发调试信息
        plugins: {
            ptype: 'tabclosemenu',
            closeTabText: '关闭当前',
            closeOtherTabsText: '关闭其他',
            closeAllTabsText: '关闭全部'
        },
        listeners: {
            tabchange: 'onTabChange'
        },
        items: []
    }]
});
