Ext.define('Hui.util.Session', {
    singleton: true,

    tokenKey: 'hui.accessToken',
    userKey: 'hui.user',

    getToken: function () {
        return sessionStorage.getItem(this.tokenKey);
    },

    getUser: function () {
        var raw = sessionStorage.getItem(this.userKey);
        return raw ? Ext.decode(raw) : null;
    },

    save: function (accessToken, user) {
        sessionStorage.setItem(this.tokenKey, accessToken);
        sessionStorage.setItem(this.userKey, Ext.encode(user));
    },

    clear: function () {
        sessionStorage.removeItem(this.tokenKey);
        sessionStorage.removeItem(this.userKey);
    }
});
