Ext.define('Hui.view.main.MainController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.main',

    requires: ['Hui.util.Api', 'Hui.util.Session', 'Hui.util.Theme'],

    // Core 暂无登出/撤销接口，退出只清本地会话
    onLogout: function () {
        Hui.util.Session.clear();
        Hui.getApplication().showLogin();
    },

    init: function () {
        var me = this;

        // Ext.util.History 只抛 change（和 ready），没有 tokenchange 事件
        me.onTokenChange = function (token) {
            me.handleToken(token);
        };

        Ext.util.History.init();
        Ext.util.History.on('change', me.onTokenChange, me);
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
            url: 'admin/system/menus/my-tree?systemCode=' + window.AppConfig.auth.systemCode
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

    // MenuTreeDto → TreeStore 节点；隐藏与停用菜单不进树。parentName 供面包屑取分组名
    mapMenu: function (list, parentName) {
        var me = this,
            nodes = [];

        Ext.each(list, function (item) {
            if (!item.visible || item.enabled === false) {
                return;
            }
            var children = item.children && item.children.length ? me.mapMenu(item.children, item.name) : null;
            nodes.push({
                text: item.name,
                iconCls: item.icon || null,
                leaf: !children,
                menu: {
                    code: item.code,
                    name: item.name,
                    route: item.route || '',
                    component: item.component || '',
                    icon: item.icon || '',
                    parentName: parentName || ''
                },
                children: children || undefined
            });
        });

        return nodes;
    },

    onMenuItemClick: function (tree, record) {
        if (record.isLeaf()) {
            this.openMenu(record.get('menu'));
        }
    },

    // 每次打开重建菜单，避免 checked 与 localStorage 里的偏好不同步
    onThemeMenu: function (button) {
        var me = this,
            prefs = Hui.util.Theme.getPrefs(),
            items = [{
                text: '暗色模式',
                checkedItem: true,
                checked: prefs.dark,
                handler: function (item) {
                    item.setChecked(!item.checked, true);
                    Hui.util.Theme.toggleDark();
                }
            }, '-'];

        Ext.each(Hui.util.Theme.palettes, function (palette) {
            items.push({
                text: palette.name,
                group: 'hui-accent',
                checkedItem: true,
                checked: palette.key === prefs.accent,
                handler: function () {
                    Hui.util.Theme.setAccent(palette.key);
                }
            });
        });

        Ext.destroy(me.themeMenu);
        me.themeMenu = Ext.create('Ext.menu.Menu', {items: items});
        me.themeMenu.showBy(button);
    },

    // 折叠/展开挂在 west panel 的 header tool 上，callback 的宿主已不是树本身，要显式取 reference
    onCollapseMenuAll: function () {
        this.lookupReference('menuTree').collapseAll();
    },

    onExpandMenuAll: function () {
        this.lookupReference('menuTree').expandAll();
    },

    onMenuFilter: function (field, value) {
        var tree = this.lookupReference('menuTree'),
            store = tree.getStore();

        if (!value) {
            store.clearFilter();
            return;
        }
        store.filterBy(function (record) {
            return record.get('text').indexOf(value) > -1;
        });
        tree.expandAll();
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

        if (exist) {
            tabPanel.setActiveTab(exist);
        } else {
            // 菜单 component 为 `目录/页面` 短路径，映射到 Hui.view 命名空间
            var viewClass = menu.component ? 'Hui.view.' + menu.component.replace(/\//g, '.') : '';

            if (viewClass && Ext.ClassManager.isCreated(viewClass)) {
                view = Ext.create(viewClass, {
                    id: tabId,
                    title: menu.name,
                    iconCls: menu.icon || null,
                    closable: true,
                    menuRoute: menu.route,
                    menuName: menu.name,
                    menuParentName: menu.parentName
                });
            } else {
                view = Ext.create('Hui.view.error.NotFound', {
                    id: tabId,
                    title: menu.name,
                    closable: true,
                    menuRoute: menu.route,
                    menuName: menu.name,
                    menuParentName: menu.parentName,
                    route: menu.route,
                    missingComponent: viewClass
                });
            }
            tabPanel.add(view);
            tabPanel.setActiveTab(view);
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
        this.setCrumb(tab);
    },

    // 面包屑：首页 / 分组 / 当前页；名称来自后端菜单，逐段转义后再当 HTML 注入
    setCrumb: function (tab) {
        var name = (tab && (tab.menuName || tab.title) || '首页').trim(),
            trail = name === '首页' ? ['首页'] : ['首页', tab.menuParentName || '', name],
            last = trail[trail.length - 1],
            html = '';

        Ext.each(trail, function (part) {
            if (!part) {
                return;
            }
            html += html ? '<span>/</span>' : '';
            html += part === last
                ? '<em>' + Ext.String.htmlEncode(part) + '</em>'
                : Ext.String.htmlEncode(part);
        });
        this.getViewModel().set('crumbHtml', html);
    },

    handleToken: function (token) {
        var me = this,
            route = me.normalizeToken(token),
            menu;

        // History.add 异步回声：与自己刚同步的 token 相同则忽略，避免 tabchange 级联
        if (route === me._lastRoute) {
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

    normalizeToken: function (token) {
        return (token || '').replace(/^#?\/?/, '');
    },

    syncHistory: function (route) {
        var me = this;

        if (!route) {
            return;
        }
        me._lastRoute = me.normalizeToken('#/' + route);
        Ext.util.History.add('#/' + route);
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
