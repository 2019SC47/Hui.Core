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
        deptName: 'hui.deptName'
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
