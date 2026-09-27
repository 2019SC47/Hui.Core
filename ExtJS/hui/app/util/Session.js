Ext.define('Hui.util.Session', {
    singleton: true,

    keys: {
        accessToken: 'hui.accessToken',
        refreshToken: 'hui.refreshToken',
        expiresAt: 'hui.expiresAt',
        account: 'hui.account',
        employeeId: 'hui.employeeId',
        orgId: 'hui.orgId',
        orgName: 'hui.orgName',
        deptName: 'hui.deptName',
        orgs: 'hui.orgs'
    },

    getAccessToken: function () {
        return sessionStorage.getItem(this.keys.accessToken);
    },

    getRefreshToken: function () {
        return sessionStorage.getItem(this.keys.refreshToken);
    },

    getAccount: function () {
        return sessionStorage.getItem(this.keys.account);
    },

    getOrgName: function () {
        return sessionStorage.getItem(this.keys.orgName);
    },

    getOrgId: function () {
        return sessionStorage.getItem(this.keys.orgId);
    },

    // 顶栏组织下拉直接用登录第 2 步 prepare 拿到的清单，不为一眼看清单再要一次口令
    saveOrgs: function (organizations) {
        sessionStorage.setItem(this.keys.orgs, Ext.encode(organizations || []));
    },

    getOrgs: function () {
        var text = sessionStorage.getItem(this.keys.orgs);

        return text ? Ext.decode(text) : [];
    },

    // 当前业务系统属于工作区偏好，要跨刷新保留、且不随退出登录清掉（重新登录回到上次那个域）。
    // 键前缀与 Core 建议的 pems:workspace:{systemCode}:{businessSystemCode} 对齐
    businessSystemKey: function () {
        return 'pems:workspace:' + window.AppConfig.auth.systemCode + ':current';
    },

    // 存的是 Core BusinessSystemDto 里壳要用到的三项：code / name / homeMenuCode。
    // 首页定位与顶栏名称都要靠 name 和 homeMenuCode，只留一个 code 字符串会让壳再去猜域叫什么
    saveBusinessSystem: function (system) {
        localStorage.setItem(this.businessSystemKey(), Ext.encode({
            code: system.code,
            name: system.name,
            homeMenuCode: system.homeMenuCode || ''
        }));
    },

    getBusinessSystemInfo: function () {
        var text = localStorage.getItem(this.businessSystemKey()),
            info;

        if (!text) {
            return null;
        }
        info = Ext.decode(text, false);

        // 这个键早先只存纯 code，读不出对象就当没定过域，退回登录重选一次，不留兼容分支
        return info && info.code ? info : null;
    },

    getBusinessSystem: function () {
        var info = this.getBusinessSystemInfo();

        return info ? info.code : null;
    },

    // 内部两步登录的组织上下文来自 prepare 返回的所选组织，Token 里只有 Id 不含名称
    saveOrg: function (org) {
        sessionStorage.setItem(this.keys.employeeId, String(org.employeeId));
        sessionStorage.setItem(this.keys.orgId, String(org.orgId));
        sessionStorage.setItem(this.keys.orgName, org.orgName);
        sessionStorage.setItem(this.keys.deptName, org.deptName);
    },

    // 保存 Core v1 TokenDto；account 仅登录成功时传入（Core 暂无 auth/me 接口）
    saveTokens: function (token, account) {
        sessionStorage.setItem(this.keys.accessToken, token.accessToken);
        sessionStorage.setItem(this.keys.refreshToken, token.refreshToken);
        sessionStorage.setItem(this.keys.expiresAt, String(Date.now() + token.expiresIn * 1000));
        if (account) {
            sessionStorage.setItem(this.keys.account, account);
        }
    },

    clear: function () {
        Ext.Object.each(this.keys, function (key) {
            sessionStorage.removeItem(this.keys[key]);
        }, this);
    }
});
