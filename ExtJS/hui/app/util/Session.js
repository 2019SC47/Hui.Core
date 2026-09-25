Ext.define('Hui.util.Session', {
    singleton: true,

    keys: {
        accessToken: 'hui.accessToken',
        refreshToken: 'hui.refreshToken',
        expiresAt: 'hui.expiresAt',
        account: 'hui.account'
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
