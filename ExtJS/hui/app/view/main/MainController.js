Ext.define('Hui.view.main.MainController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.main',

    requires: ['Hui.util.Api', 'Hui.util.Session', 'Hui.util.GridLayoutManager'],

    // 退出必须撤销服务端 Refresh Token，只清本地会话的话 Token 在有效期内还能继续用
    onLogout: function () {
        var refreshToken = Hui.util.Session.getRefreshToken();

        Hui.util.Api.request({
            url: 'auth/logout',
            method: 'POST',
            data: { refreshToken: refreshToken }
        }).then(function () {
            Hui.util.Session.clear();
            Hui.getApplication().showLogin();
        }).catch(function () {
            // 撤销失败也要把用户送离已登录态，服务端残留的 Token 由短有效期兜底
            Hui.util.Session.clear();
            Hui.getApplication().showLogin();
        });
    },

    init: function () {
        var me = this;

        me._openingTabs = {};

        me._workItemBusinessOpenHandler = function (actionCode, data) {
            me.openWorkItemBusiness(actionCode, data);
        };
        Ext.GlobalEvents.on('workitembusinessopen', me._workItemBusinessOpenHandler, me);

        // Ext.util.History 只抛 change（和 ready），没有 tokenchange 事件
        me.onTokenChange = function (token) {
            me.handleToken(token);
        };

        Ext.util.History.init();
        Ext.util.History.on('change', me.onTokenChange, me);
    },

    destroy: function () {
        // 卸载必须用 init 里绑的同一个事件名；写成历史遗留的 'tokenchange' 解绑不到，
        // 上一个账号的控制器会继续响应 hash 变更
        Ext.util.History.un('change', this.onTokenChange, this);
        if (this._workItemBusinessOpenHandler) {
            Ext.GlobalEvents.un('workitembusinessopen', this._workItemBusinessOpenHandler, this);
            this._workItemBusinessOpenHandler = null;
        }
        this.callParent(arguments);
    },

    onAfterRender: function () {
        var me = this;

        if (me._started) {
            return;
        }
        me._started = true;
        me.lookupReference('menuTree').setLoading(true);
        // 业务系统在登录时先定下并存进 Session，运行期可从顶栏切换到当前组织下的其他可用平台
        me.businessSystem = Hui.util.Session.getBusinessSystemInfo();
        if (!me.businessSystem) {
            // 域没定过说明会话不完整，回登录重走一次比带着空维度发所有请求清楚
            Hui.getApplication().showLogin();
            return;
        }
        me.businessSystemCode = me.businessSystem.code;
        Promise.all([me.loadPermissions(), me.loadMenu(), me.loadProfile()]).then(function () {
            me.handleToken(Ext.util.History.getToken());
        });
    },

    // 顶栏的姓名与头像不在 Token 里，只能问 auth/me。失败不挡主界面：
    // 拿不到就继续用登录输入的账号 + 默认图标，比把整壳卡在加载态好
    loadProfile: function () {
        var me = this;

        return Hui.util.Api.request({ url: 'auth/me' }).then(function (profile) {
            var apiRoot;

            if (!profile) {
                return null;
            }
            // avatar 是 Core 的站内路径（/api/v1/seed-assets/...）：正式部署前后端同源可以直接用，
            // 本机开发的 API 在另一个端口，必须按 baseUrl 的 origin 拼成绝对地址才取到资产
            if (profile.avatar) {
                apiRoot = new URL(window.AppConfig.auth.baseUrl, location.href);
                profile.avatar = new URL(profile.avatar, apiRoot).href;
            }
            Hui.util.Session.saveProfile(profile);
            me.getViewModel().set({
                name: profile.name || '',
                avatar: profile.avatar || ''
            });
            return null;
        }, function () {
            return null;
        });
    },

    // 齿轮菜单的「切换平台」子菜单：每次展开都按当前组织实时读取可进入的业务系统，
    // 避免继续使用登录时缓存的旧清单。当前平台只做勾选展示，不允许重复切换。
    onBusinessSystemMenuExpand: function (item) {
        var me = this;

        item.menu.removeAll();
        item.menu.add({
            text: '正在加载...',
            disabled: true
        });

        Hui.util.Api.request({
            url: 'admin/system/menus/my-business-systems?systemCode=' +
                encodeURIComponent(window.AppConfig.auth.systemCode)
        }).then(function (list) {
            item.menu.removeAll();
            list = list || [];

            if (!list.length) {
                item.menu.add({
                    text: '当前组织没有可进入的平台',
                    disabled: true
                });
                return;
            }

            Ext.each(list, function (system) {
                var isCurrent = system.code === me.businessSystemCode;

                item.menu.add({
                    text: system.name,
                    iconCls: isCurrent ? 'x-fa fa-check' : (system.icon || ''),
                    disabled: isCurrent,
                    handler: function () {
                        me.switchBusinessSystem(system);
                    }
                });
            });
        }).catch(function (error) {
            item.menu.removeAll();
            item.menu.add({
                text: '平台加载失败：' + (error.title || '请求失败'),
                disabled: true
            });
        });
    },

    switchBusinessSystem: function (system) {
        var me = this;

        if (!system || system.code === me.businessSystemCode) {
            return Ext.Promise.resolve();
        }

        Hui.util.GridLayoutManager.resetContextCache();
        me.applyBusinessSystem(system);
        return me.reloadBusinessSystemContext();
    },

    reloadBusinessSystemContext: function (showHome) {
        var me = this;

        showHome = showHome !== false;

        me.closeBusinessTabs();
        me._homeMenuCode = null;
        me._menuNodes = [];
        me.lookupReference('menuTree').setLoading(true);

        return Promise.all([me.loadPermissions(), me.loadMenu()]).then(function () {
            if (showHome) {
                me.showHome();
            }
        }).catch(function (error) {
            me.lookupReference('menuTree').setLoading(false);
            me.showMenuState('平台切换失败：' + (error.title || '请求失败 (' + error.status + ')'),
                true, me.reloadBusinessSystemContext);
            me.showWorkspaceEmpty();
            throw error;
        });
    },

    // 齿轮菜单的「切换组织」子菜单：每次展开都按当前 Token 实时读本人可登录的组织（orgs/mine）。
    // Core 让 mine 复用登录 prepare 的同一套过滤，所以不会出现「登录看得到、切不到」，也不用再要一次口令
    onOrgMenuExpand: function (item) {
        var me = this;

        item.menu.removeAll();
        item.menu.add({
            text: '正在加载...',
            disabled: true
        });

        Hui.util.Api.request({
            url: 'admin/system/orgs/mine'
        }).then(function (list) {
            item.menu.removeAll();
            list = list || [];

            if (list.length < 2) {
                item.menu.add({
                    text: list.length ? '当前账号只有一个组织' : '当前账号没有可用的组织',
                    disabled: true
                });
                return;
            }

            Ext.each(list, function (org) {
                var isCurrent = String(org.orgId) === String(Hui.util.Session.getOrgId());

                item.menu.add({
                    text: org.orgName,
                    tooltip: org.topDeptName + ' / ' + org.deptName,
                    iconCls: isCurrent ? 'x-fa fa-check' : '',
                    disabled: isCurrent,
                    handler: function () {
                        me.switchOrg(org);
                    }
                });
            });
        }).catch(function (error) {
            item.menu.removeAll();
            item.menu.add({
                text: '组织加载失败：' + (error.title || '请求失败'),
                disabled: true
            });
        });
    },

    // orgs/switch 校验通过后直接换组织上下文并重新签发内部 Token，不复用登录票据、不要口令；
    // 旧的 Access Token 到过期前仍然有效，所以本地两个令牌整体覆盖即可
    switchOrg: function (org) {
        var me = this;

        Hui.util.Api.request({
            url: 'admin/system/orgs/switch',
            method: 'POST',
            data: { orgId: org.orgId }
        }).then(function (token) {
            Hui.util.Session.saveTokens(token);
            Hui.util.Session.saveOrg(org);
            me.refreshContextChips();
            me.reloadAfterOrgSwitch();
        }).catch(function (error) {
            // 失败只剩「本人员工身份覆盖不到」和「组织或部门已禁用」两类业务原因，直接回显文案
            Ext.toast(error.title || '切换组织失败 (' + error.status + ')');
        });
    },

    // 组织换了，能看什么、在哪个业务系统里工作都可能跟着变：权限、可进入业务系统、菜单和布局缓存整体重来
    reloadAfterOrgSwitch: function () {
        var me = this,
            active = me.lookupReference('maintab').getActiveTab(),
            route = active && active.menuRoute;

        Hui.util.GridLayoutManager.resetContextCache();
        me.closeBusinessTabs();
        me.lookupReference('menuTree').setLoading(true);

        me.loadBusinessSystemsForOrg().then(function (usable) {
            if (!usable) {
                me.lookupReference('menuTree').setLoading(false);
                me.showMenuState('当前账号在该组织下没有可进入的业务系统', false);
                me.showWorkspaceEmpty();
                return null;
            }
            return Promise.all([me.loadPermissions(), me.loadMenu(), me.loadProfile()]).then(function () {
                var menu = route ? me.findMenuByRoute(route) : null;

                if (menu) {
                    me.openMenu(menu);
                } else {
                    me.showHome();
                }
            });
        }).catch(function (error) {
            me.lookupReference('menuTree').setLoading(false);
            // 这里重试要重跑整条上下文链，只刷菜单会把旧域留下来越界显示
            me.showMenuState('上下文重载失败：' + (error.title || '请求失败 (' + error.status + ')'),
                true, me.reloadAfterOrgSwitch);
        });
    },

    // 能不能留在当前业务系统以 my-business-systems 的实时返回为准，登录时缓存那条域可能已被收权
    loadBusinessSystemsForOrg: function () {
        var me = this;

        return Hui.util.Api.request({
            url: 'admin/system/menus/my-business-systems?systemCode=' +
                encodeURIComponent(window.AppConfig.auth.systemCode)
        }).then(function (list) {
            var current;

            list = list || [];
            current = Ext.Array.findBy(list, function (item) {
                return item.code === me.businessSystemCode;
            });
            if (current) {
                me.applyBusinessSystem(current);
                return true;
            }
            if (list.length === 1) {
                me.applyBusinessSystem(list[0]);
                Ext.toast('该组织只能进入「' + list[0].name + '」，已自动切换');
                return true;
            }
            if (list.length > 1) {
                return me.chooseBusinessSystem(list);
            }
            return false;
        });
    },

    applyBusinessSystem: function (system) {
        var me = this;

        Hui.util.Session.saveBusinessSystem(system);
        me.businessSystem = Hui.util.Session.getBusinessSystemInfo();
        me.businessSystemCode = me.businessSystem.code;
        me.refreshContextChips();
    },

    chooseBusinessSystem: function (list) {
        var me = this;

        return new Ext.Promise(function (resolve) {
            var win = Ext.create('Ext.window.Window', {
                title: '选择要进入的业务系统',
                width: 380,
                modal: true,
                resizable: false,
                closable: false,
                bodyPadding: 12,
                layout: { type: 'vbox', align: 'stretch' },
                defaults: { margin: '0 0 8' },
                items: [{
                    xtype: 'component',
                    cls: 'hui-state-text',
                    html: '当前组织进不去原业务系统，换一个：'
                }].concat(Ext.Array.map(list, function (system) {
                    return {
                        xtype: 'button',
                        text: system.name,
                        iconCls: system.icon || 'x-fa fa-folder',
                        handler: function () {
                            me.applyBusinessSystem(system);
                            // 先定结果再关窗：win.close() 会同步触发下面的 close 监听，
                            // 顺序反了 promise 就被判成"没选"，换组织后整条上下文链不会重载
                            resolve(true);
                            win.close();
                        }
                    };
                })),
                listeners: {
                    // 没有"取消"可走：留在一个进不去的域里只会让后续请求全部越界
                    close: function () {
                        resolve(false);
                    }
                }
            });

            win.show();
        });
    },

    // 顶栏两个标签都跟着上下文走：组织换了名字可能换，业务系统被重算过名称也要跟上
    refreshContextChips: function () {
        this.getView().getViewModel().set({
            orgName: Hui.util.Session.getOrgName() || '',
            businessName: (Hui.util.Session.getBusinessSystemInfo() || {}).name || ''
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
            url: 'admin/system/menus/my-tree?systemCode=' + window.AppConfig.auth.systemCode +
                '&businessSystemCode=' + encodeURIComponent(me.businessSystemCode || '')
        }).then(function (list) {
            me._droppedMenus = [];
            me._menuNodes = me.mapMenu(list || []);
            me.lookupReference('menuTree').setLoading(false);

            if (me._droppedMenus.length) {
                // 被隐藏的菜单只给开发留线索：用户看不到死入口，也不需要知道自己被过滤了什么
                console.warn('ExtJS 未实现、已从菜单隐藏的项：' + me._droppedMenus.join('、'));
            }
            if (!me._menuNodes.length) {
                me.showMenuState('当前业务系统下没有可用菜单', false);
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

    // MenuTreeDto → TreeStore 节点；隐藏与停用菜单不进树。path 是给面包屑用的祖先名称链
    // Core 给 extjs 种的菜单里有 School / ERP 那批"后端先行、页面还没写"的行，
    // 点到就是 NotFound，等于给用户死入口，所以这里按实现能力先过滤掉（见规划 §9.2）
    mapMenu: function (list, path) {
        var me = this,
            nodes = [];

        Ext.each(list, function (item) {
            var children, nodePath;

            if (!item.visible || item.enabled === false) {
                return;
            }
            nodePath = path ? path.concat(item.name) : [item.name];
            children = item.children && item.children.length
                ? me.mapMenu(item.children, nodePath)
                : null;

            if (children) {
                // 子级全被过滤光的目录不要留成一个点开没内容的死分组
                if (!children.length) {
                    return;
                }
            } else if (!me.hasPage(item)) {
                me._droppedMenus.push(item.code + ' → ' + (item.component || '无 component'));
                return;
            }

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
                    permissionCode: item.permissionCode || item.code,
                    path: path || []
                },
                children: children || undefined
            });
        });

        return nodes;
    },

    // 能不能打开由外壳判定：动态页交给运行期脚本（打不中会在页签里说明原因），编译页要求类已加载
    hasPage: function (item) {
        var component = item.component || '';

        if (this.dynPageRe.test(component)) {
            return true;
        }
        if (!component) {
            return false;
        }
        return Ext.ClassManager.isCreated('Hui.view.' + component.replace(/\//g, '.'));
    },

    onMenuItemClick: function (tree, record) {
        if (record.isLeaf()) {
            this.openMenu(record.get('menu'));
        }
    },

    // 首页「常用功能」与菜单选择窗用：只摊平能打开的叶子，目录节点也有 menu 但不是页面
    listLeafMenus: function () {
        var out = [];

        (function walk(nodes) {
            Ext.each(nodes || [], function (node) {
                if (node.children && node.children.length) {
                    walk(node.children);
                    return;
                }
                if (node.menu) {
                    out.push(node.menu);
                }
            });
        })(this._menuNodes || []);

        return out;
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

    // 菜单 component 约定：`dyn:<Name>` 为运行期脚本页，外壳加载 resources/pages/<Name>/query.js 后调用全局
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
                // 解析出来的业务首页钉在页签栏上，形态与 ERP_A 的主页签一致
                closable: menu.code !== me._homeMenuCode,
                menuCode: menu.code,
                menuRoute: menu.route,
                menuName: menu.name,
                menuPath: menu.path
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
    onOpenWorkItems: function () {
        var menu = {
            code: 'personal.workitems',
            name: '我的待办',
            route: 'personal/workitems',
            component: 'workflow/Todo',
            icon: 'x-fa fa-inbox',
            path: ['我的待办']
        };
        this.openMenu(menu);
    },

    openWorkItemBusiness: function (actionCode, data) {
        var me = this,
            targetSystemCode = data && data.businessSystemCode;

        if (actionCode !== 'erp.purchase.request.open') {
            Ext.toast('当前客户端暂不支持这个待办业务动作');
            return;
        }
        if (!targetSystemCode || targetSystemCode === me.businessSystemCode) {
            me.openWorkItemBusinessInCurrentSystem(actionCode, data);
            return;
        }

        Hui.util.Api.request({
            url: 'admin/system/menus/my-business-systems?systemCode=' +
                encodeURIComponent(window.AppConfig.auth.systemCode)
        }).then(function (systems) {
            var target = Ext.Array.findBy(systems || [], function (system) {
                return system.code === targetSystemCode;
            });

            if (!target) {
                Ext.toast('当前组织没有进入目标业务系统的权限');
                return;
            }
            Hui.util.GridLayoutManager.resetContextCache();
            me.applyBusinessSystem(target);
            return me.reloadBusinessSystemContext(false).then(function () {
                me.openWorkItemBusinessInCurrentSystem(actionCode, data);
            });
        }).catch(function (error) {
            Ext.toast(error.title || '业务系统切换失败 (' + error.status + ')');
        });
    },

    openWorkItemBusinessInCurrentSystem: function (actionCode, data) {
        var menu,
            tab;

        if (actionCode !== 'erp.purchase.request.open') {
            Ext.toast('当前客户端暂不支持这个待办业务动作');
            return;
        }
        menu = this.findMenuByCode('erp.purchase.request');
        if (!menu) {
            Ext.toast('当前账号没有采购请购页面权限');
            return;
        }
        this.openMenu(menu.menu || menu);
        tab = Ext.getCmp(this.makeTabId('erp.purchase.request'));
        if (tab && tab.applyWorkItemContext) {
            tab.applyWorkItemContext(data || {});
        }
    },


    addTab: function (tabId, menu, view) {
        var tabPanel = this.lookupReference('maintab');

        this._openingTabs[tabId] = false;
        tabPanel.add(view);
        tabPanel.setActiveTab(view);
        this.syncHistory(menu.route);

        // 首页不进「最近打开」：它每次切系统都在，记进去只会挤掉真正用过的入口。
        // 不能拿 _homeMenuCode 比：reloadBusinessSystemContext 会先把它清成 null，
        // 那条路径上打开的首页就被当成普通页签记了一次，所以现场按配置解析。
        var homeMenu = this.resolveHomeMenu();

        if (!homeMenu || menu.code !== homeMenu.code) {
            Hui.util.HomePreferences.pushRecentMenu(this.businessSystemCode, menu);
            Ext.globalEvents.fireEvent('huirecentmenu', this.businessSystemCode, menu);
        }
    },

    // 同一脚本只拉一次：Ext.Loader.loadScript 内部不去重，二次打开要直接命中 window 上的工厂。
    // 回调签名 (panel, reasonText)：panel 为空时用 reasonText 说明是脚本没拉到还是没按约定写工厂
    loadDynPage: function (name, tabConfig, callback) {
        // 动态页放在 resources/pages 下，是为了让 `sencha app build production` 按资源目录整份带进产物；
        // index.html 与 resources 在开发目录和生产产物里都同级，所以这条相对路径两边通用
        var url = 'resources/pages/' + name + '/query.js',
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

    findMenuByCode: function (code) {
        function walk(nodes) {
            for (var i = 0; i < nodes.length; i++) {
                var node = nodes[i];

                if (node.menu.code === code) {
                    return node;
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

    // 目录下第一个可访问叶子：Core 的 homeMenuCode 既可能指页面也可能指目录
    firstLeafMenu: function (node) {
        var children = node.children || [],
            i,
            found;

        if (!children.length) {
            return node.menu;
        }
        for (i = 0; i < children.length; i++) {
            found = this.firstLeafMenu(children[i]);
            if (found) {
                return found;
            }
        }
        return null;
    },

    // 首页跟业务系统走：homeMenuCode 有页面就用它，是目录就用目录下第一个叶子，
    // 该编码在当前权限里不存在（Core 目前就没给 platform/community 建首页菜单行）就用本域第一个叶子
    resolveHomeMenu: function () {
        var me = this,
            code = (me.businessSystem || {}).homeMenuCode,
            node,
            i,
            leaf;

        if (code) {
            node = me.findMenuByCode(code);
            if (node) {
                return me.firstLeafMenu(node);
            }
        }
        for (i = 0; i < (me._menuNodes || []).length; i++) {
            leaf = me.firstLeafMenu(me._menuNodes[i]);
            if (leaf) {
                return leaf;
            }
        }
        return null;
    },

    showHome: function () {
        var me = this,
            menu = me.resolveHomeMenu();

        if (!menu) {
            me.showWorkspaceEmpty();
            return;
        }
        me._homeMenuCode = menu.code;
        me.openMenu(menu);
    },

    // 本域一张页都没有（权限没给或页面还没实现）：给明确状态，不拿框架信息页冒充首页，也不留空白页签
    showWorkspaceEmpty: function () {
        var me = this,
            tabId = me.makeTabId('workspace-empty'),
            exist = Ext.getCmp(tabId),
            name = (me.businessSystem || {}).name || '';

        me._homeMenuCode = null;
        if (exist) {
            me.lookupReference('maintab').setActiveTab(exist);
            return;
        }
        me.lookupReference('maintab').add(Ext.create('Ext.panel.Panel', {
            id: tabId,
            title: '首页',
            closable: false,
            menuName: name ? name + ' · 首页' : '首页',
            bodyPadding: 24,
            layout: {
                type: 'vbox',
                align: 'center',
                pack: 'center'
            },
            items: [{
                xtype: 'component',
                cls: 'hui-state-text',
                html: '当前业务系统没有可用页面。<br>请联系管理员为该账号开通此业务系统下的菜单与页面权限。'
            }]
        }));
        me.lookupReference('maintab').setActiveTab(me.lookupReference('maintab').items.last());
    },

    // 换组织后旧页签的数据属于上一个组织的上下文，留着会让 hash 与菜单树对不上；钉住的首页页签也一样
    closeBusinessTabs: function () {
        var tabs = this.lookupReference('maintab'),
            all = [];

        tabs.items.each(function (tab) {
            all.push(tab);
        });
        Ext.each(all, function (tab) {
            tabs.remove(tab, true);
        });
        this._openingTabs = {};
    },

    onTabChange: function (tabPanel, tab) {
        if (tab && tab.menuRoute) {
            this.syncHistory(tab.menuRoute);
        }
        this.setCrumb(tab);
    },

    // 面包屑按完整菜单路径拼：ERP / School 的层级会比现在深，只记一层父级不够用。
    // 名称全部来自后端菜单，逐段转义后再当 HTML 注入
    setCrumb: function (tab) {
        var trail = tab && tab.menuPath && tab.menuPath.length
                ? tab.menuPath.concat([tab.menuName || tab.title])
                : [tab && (tab.menuName || tab.title) || '首页'],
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
            me.showHome();
            return;
        }

        if (route === 'personal/workitems') {
            me.onOpenWorkItems();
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

    showMenuState: function (text, showRetry, retryHandler) {
        var state = this.lookupReference('menuState');

        this.lookupReference('menuStateText').setHtml(text);
        // 重试按钮是共用的一个实例：整条上下文链失败时的重试与只刷菜单的重试不是同一件事
        this.lookupReference('menuStateRetry').setHandler(retryHandler || this.onRefreshMenu, this);
        this.lookupReference('menuStateRetry').setHidden(!showRetry);
        state.up('container').getLayout().setActiveItem(state);
    }
});
