/**
 * 首页本地偏好：常用功能与最近打开，读写 localStorage。
 *
 * key 同时带账号与业务系统码：同一浏览器切账号、切组织、切业务系统都不能串用，
 * 否则会出现「在 ERP 里配好的入口出现在 OA 首页」这类无法解释的错觉。
 * Core 目前没有 per-user 偏好端点，所以这里只保证本机本浏览器，换设备不同步（已作为需求提交）。
 */
Ext.define('Hui.util.HomePreferences', {
    statics: {
        commonPrefix: 'hui.home.common.',
        recentPrefix: 'hui.home.recent.',
        recentMax: 10,
        commonMax: 12,

        /** 账号 + 业务系统组成的命名空间后缀 */
        scopeKey: function (systemCode) {
            var account = Hui.util.Session.getAccount() || 'anonymous';

            return account + '.' + (systemCode || 'default');
        },

        readList: function (prefix, systemCode) {
            var raw = localStorage.getItem(prefix + this.scopeKey(systemCode));
            var list = raw ? Ext.JSON.decode(raw, true) : [];

            return Ext.isArray(list) ? list.filter(function (item) {
                return item && item.code;
            }) : [];
        },

        writeList: function (prefix, systemCode, list) {
            try {
                localStorage.setItem(prefix + this.scopeKey(systemCode), Ext.JSON.encode(list || []));
            } catch (e) {
                // 隐私模式与配额满：首页偏好丢了不影响业务，不能因此打断操作
            }
        },

        getCommonMenus: function (systemCode) {
            return this.readList(this.commonPrefix, systemCode).slice(0, this.commonMax);
        },

        setCommonMenus: function (systemCode, list) {
            this.writeList(this.commonPrefix, systemCode, (list || []).slice(0, this.commonMax));
        },

        getRecentMenus: function (systemCode) {
            return this.readList(this.recentPrefix, systemCode).slice(0, this.recentMax);
        },

        /** 打开页签后记录一条：按 code 去重后插到最前 */
        pushRecentMenu: function (systemCode, menu) {
            var me = this;
            var list = me.readList(me.recentPrefix, systemCode).filter(function (item) {
                return item.code !== menu.code;
            });

            list.unshift(me.toEntry(menu, Date.now()));
            me.writeList(me.recentPrefix, systemCode, list.slice(0, me.recentMax));
        },

        /** 菜单对象（外壳的 menu 结构）或本地缓存条目 → 统一条目 */
        toEntry: function (menu, visitedAt) {
            return {
                code: menu.code,
                name: menu.name || '',
                icon: menu.icon || '',
                route: menu.route || '',
                component: menu.component || '',
                path: Ext.isArray(menu.path) ? menu.path.join(' / ') : (menu.path || ''),
                visitedAt: visitedAt || 0
            };
        }
    }
});
