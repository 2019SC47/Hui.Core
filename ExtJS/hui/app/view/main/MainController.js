Ext.define('Hui.view.main.MainController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.main',

    requires: ['Hui.util.Api'],

    init: function () {
        var me = this;

        me.onTokenChange = function (token) {
            me.handleToken(token);
        };

        Ext.util.History.init();
        Ext.util.History.on('tokenchange', me.onTokenChange);
    },

    destroy: function () {
        Ext.util.History.un('tokenchange', this.onTokenChange);
        this.callParent(arguments);
    },

    onAfterRender: function () {
        var me = this;

        if (me._started) {
            return;
        }
        me._started = true;
        me.lookupReference('menuTree').setLoading(true);
        me.loadMenu().then(function () {
            me.handleToken(Ext.util.History.getToken());
        });
    },

    onRefreshMenu: function () {
        var me = this;

        me.showMenuTree();
        me.lookupReference('menuTree').setLoading(true);
        me.loadMenu();
    },

    loadMenu: function () {
        var me = this;

        return Hui.util.Api.request({
            url: 'system/menus/my-tree?systemCode=' + window.AppConfig.auth.systemCode
        }).then(function (list) {
            me._menuNodes = me.mapMenu(list || []);
            me.lookupReference('menuTree').setLoading(false);

            if (!me._menuNodes.length) {
                me.showMenuState('当前账号无可见菜单', false);
                return;
            }
            me.showMenuTree();
            me.lookupReference('menuTree').getStore().setRootNode({
                expanded: true,
                children: me._menuNodes
            });
        }).catch(function (error) {
            me.lookupReference('menuTree').setLoading(false);
            me.showMenuState('菜单加载失败：' + (error.title || '请求失败 (' + error.status + ')'), true);
        });
    },

    // MenuTreeDto → TreeStore 节点；隐藏与停用菜单不进树
    mapMenu: function (list) {
        var me = this,
            nodes = [];

        Ext.each(list, function (item) {
            if (!item.visible || item.enabled === false) {
                return;
            }
            var children = item.children && item.children.length ? me.mapMenu(item.children) : null;
            nodes.push({
                text: item.name,
                iconCls: item.icon ? 'x-fa ' + item.icon : null,
                leaf: !children,
                menu: {
                    code: item.code,
                    name: item.name,
                    route: item.route || '',
                    component: item.component || ''
                },
                children: children || undefined
            });
        });

        return nodes;
    },

    onMenuItemClick: function (tree, record) {
        console.log('[debug] itemclick', record.get('text'), record.isLeaf());
        if (record.isLeaf()) {
            this.openMenu(record.get('menu'));
        }
    },

    // Ext 组件 id 只允许字母数字与 _ -，菜单 code/route 需规整
    makeTabId: function (key) {
        return 'tab-' + key.replace(/[^A-Za-z0-9_-]+/g, '_');
    },

    openMenu: function (menu) {
        var me = this,
            tabPanel = me.lookupReference('maintab'),
            tabId = me.makeTabId(menu.code),
            exist = Ext.getCmp(tabId),
            view;

        console.log('[debug] openMenu', tabId, 'exist:', !!exist, 'cls:', menu.component, Ext.ClassManager.isCreated(menu.component));

        if (exist) {
            tabPanel.setActiveTab(exist);
        } else {
          try {
            if (menu.component && Ext.ClassManager.isCreated(menu.component)) {
                view = Ext.create(menu.component, {
                    id: tabId,
                    title: menu.name,
                    iconCls: menu.icon ? 'x-fa ' + menu.icon : null,
                    closable: true,
                    menuRoute: menu.route
                });
            } else {
                view = Ext.create('Hui.view.error.NotFound', {
                    id: tabId,
                    title: menu.name,
                    closable: true,
                    menuRoute: menu.route,
                    route: menu.route,
                    missingComponent: menu.component
                });
            }
            tabPanel.add(view);
            tabPanel.setActiveTab(view);
            console.log('[debug] tab added', tabPanel.items.getCount());
          } catch (e) {
            console.log('[debug] openMenu EXCEPTION: ' + e.message + ' | ' + e.stack);
          }
        }
        me.syncHistory(menu.route);
    },

    findMenuByRoute: function (route) {
        function walk(nodes) {
            for (var i = 0; i < nodes.length; i++) {
                var node = nodes[i];
                if (node.menu.route && node.menu.route === route) {
                    return node.menu;
                }
                if (node.children) {
                    var found = walk(node.children);
                    if (found) {
                        return found;
                    }
                }
            }
            return null;
        }

        return walk(this._menuNodes || []);
    },

    onTabChange: function (tabPanel, tab) {
        if (tab && tab.menuRoute) {
            this.syncHistory(tab.menuRoute);
        }
    },

    handleToken: function (token) {
        var me = this,
            route = (token || '').replace(/^#?\/?/, ''),
            menu;

        if (me._silentHistory) {
            return;
        }

        if (!route || route === 'home') {
            me.lookupReference('maintab').setActiveTab('homeTab');
            return;
        }

        menu = me.findMenuByRoute(route);
        if (menu) {
            me.openMenu(menu);
        } else {
            me.openUnknownRoute(route);
        }
    },

    openUnknownRoute: function (route) {
        var tabPanel = this.lookupReference('maintab'),
            tabId = this.makeTabId('404-' + route),
            exist = Ext.getCmp(tabId);

        if (exist) {
            tabPanel.setActiveTab(exist);
            return;
        }
        tabPanel.add(Ext.create('Hui.view.error.NotFound', {
            id: tabId,
            title: '页面不存在',
            closable: true,
            route: route
        }));
        tabPanel.setActiveTab(tabPanel.items.last());
    },

    syncHistory: function (route) {
        var me = this;

        if (!route) {
            return;
        }
        me._silentHistory = true;
        Ext.util.History.add('#/' + route);
        me._silentHistory = false;
    },

    showMenuTree: function () {
        this.lookupReference('menuState').up('container').getLayout().setActiveItem(
            this.lookupReference('menuTree')
        );
    },

    showMenuState: function (text, showRetry) {
        var state = this.lookupReference('menuState');

        this.lookupReference('menuStateText').setHtml(text);
        this.lookupReference('menuStateRetry').setHidden(!showRetry);
        state.up('container').getLayout().setActiveItem(state);
    }
});
