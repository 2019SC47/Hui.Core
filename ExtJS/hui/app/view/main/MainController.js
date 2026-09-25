Ext.define('Hui.view.main.MainController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.main',

    requires: ['Hui.util.Api', 'Hui.util.Session'],

    // Core 暂无登出/撤销接口，退出只清本地会话
    onLogout: function () {
        Hui.util.Session.clear();
        Hui.getApplication().showLogin();
    },

    init: function () {
        var me = this;

        me._openingTabs = {};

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
        Promise.all([me.loadPermissions(), me.loadMenu()]).then(function () {
            me.handleToken(Ext.util.History.getToken());
        });
    },

    loadPermissions: function () {
        var cache = window.AppPermissions = window.AppPermissions || {
            all: false,
            codes: {},
            can: function (code) {
                return this.all || !!this.codes[code];
            }
        };

        return Hui.util.Api.request({
            url: 'admin/system/menus/my-permissions'
        }).then(function (list) {
            cache.all = false;
            cache.codes = {};
            Ext.each(list || [], function (code) {
                if (code === '*') {
                    cache.all = true;
                } else if (code) {
                    cache.codes[code] = true;
                }
            });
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

    // 菜单 component 约定：`dyn:<Name>` 为运行期脚本页，外壳加载 pages/<Name>/query.js 后调用全局
    // 工厂 <Name>_Query(tabConfig) 取回面板；其余值按 `目录/页面` 短路径映射 Hui.view 编译类。
    // <Name> 既是目录名也是 window 上的键名，限定成标识符，不让菜单里的字符串拼进脚本 URL。
    dynPageRe: /^dyn:([A-Za-z][A-Za-z0-9_]*)$/,

    openMenu: function (menu) {
        var me = this,
            tabPanel = me.lookupReference('maintab'),
            tabId = me.makeTabId(menu.code),
            exist = Ext.getCmp(tabId),
            dynamic = me.dynPageRe.exec(menu.component || ''),
            viewClass,
            tabConfig = {
                id: tabId,
                title: menu.name,
                iconCls: menu.icon || null,
                closable: true,
                menuCode: menu.code,
                menuRoute: menu.route,
                menuName: menu.name,
                menuParentName: menu.parentName
            };

        if (exist) {
            tabPanel.setActiveTab(exist);
            me.syncHistory(menu.route);
            return;
        }

        if (dynamic) {
            // 脚本页是异步加载的，在途时重复点同一菜单只认第一次，否则同一个 id 会挂进两份面板
            if (me._openingTabs[tabId]) {
                return;
            }
            me._openingTabs[tabId] = true;
            me.loadDynPage(dynamic[1], tabConfig, function (panel, reasonText) {
                me.addTab(tabId, menu, panel || Ext.create('Hui.view.error.NotFound',
                    Ext.apply({ reasonText: reasonText }, tabConfig)));
            });
            return;
        }

        // 菜单 component 为 `目录/页面` 短路径，映射到 Hui.view 命名空间
        viewClass = menu.component ? 'Hui.view.' + menu.component.replace(/\//g, '.') : '';
        me.addTab(tabId, menu, viewClass && Ext.ClassManager.isCreated(viewClass)
            ? Ext.create(viewClass, tabConfig)
            : Ext.create('Hui.view.error.NotFound', Ext.apply({ missingComponent: viewClass }, tabConfig)));
    },

    // 页签身份必须在构造期交给组件：Identifiable.setId 只改 this.id，不重新登记 ComponentManager，
    // 事后补 id 会让 Ext.getCmp 查不到，重复点同一菜单就挂出第二个同名页签
    addTab: function (tabId, menu, view) {
        var tabPanel = this.lookupReference('maintab');

        this._openingTabs[tabId] = false;
        tabPanel.add(view);
        tabPanel.setActiveTab(view);
        this.syncHistory(menu.route);
    },

    // 同一脚本只拉一次：Ext.Loader.loadScript 内部不去重，二次打开要直接命中 window 上的工厂。
    // 回调签名 (panel, reasonText)：panel 为空时用 reasonText 说明是脚本没拉到还是没按约定写工厂
    loadDynPage: function (name, tabConfig, callback) {
        var url = 'pages/' + name + '/query.js',
            factory = window[name + '_Query'];

        if (factory) {
            callback(factory(tabConfig));
            return;
        }
        Ext.Loader.loadScript({
            url: url,
            onLoad: function () {
                var pageFactory = window[name + '_Query'];

                callback(pageFactory ? pageFactory(tabConfig) : null,
                    pageFactory ? null : '页面脚本 ' + url + ' 没有定义 ' + name + '_Query 工厂');
            },
            onError: function () {
                callback(null, '页面脚本 ' + url + ' 加载失败');
            }
        });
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
