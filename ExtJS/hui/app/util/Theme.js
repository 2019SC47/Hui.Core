Ext.define('Hui.util.Theme', {
    singleton: true,

    // 主色预设只驱动 --hui-accent*；明暗底色由 body.hui-dark 决定。
    // tint 分亮/暗两值：暗色下选中行不能用浅色系，否则会糊成一片白。
    palettes: [{
        key: 'lan',
        name: '靛蓝',
        accent: '#1784C7',
        dark: '#126FA8',
        tint: '#E7F2F9',
        tintDark: '#2F4256'
    }, {
        key: 'qing',
        name: '深青绿',
        accent: '#17787F',
        dark: '#115C62',
        tint: '#E7F1F2',
        tintDark: '#2B4448'
    }, {
        key: 'song',
        name: '松绿',
        accent: '#1F7A4D',
        dark: '#165C39',
        tint: '#E7F2EC',
        tintDark: '#2C4438'
    }, {
        key: 'po',
        name: '琥珀',
        accent: '#B07A12',
        dark: '#8A5F0B',
        tint: '#F6EFE1',
        tintDark: '#4A3F28'
    }, {
        key: 'shi',
        name: '石榴红',
        accent: '#A83232',
        dark: '#822424',
        tint: '#F6E9E9',
        tintDark: '#4A3033'
    }],

    prefKey: 'hui.theme',

    find: function (key) {
        var found = null;

        Ext.each(this.palettes, function (palette) {
            if (palette.key === key) {
                found = palette;
                return false;
            }
        });
        return found;
    },

    getPrefs: function () {
        var raw = localStorage.getItem(this.prefKey),
            prefs;

        if (raw) {
            try {
                prefs = Ext.decode(raw);
            } catch (e) {
                prefs = null;
            }
            if (prefs && this.find(prefs.accent)) {
                return prefs;
            }
        }
        return {accent: this.palettes[0].key, dark: false};
    },

    apply: function (prefs) {
        var me = this,
            palette,
            root = document.documentElement;

        prefs = prefs || me.getPrefs();
        palette = me.find(prefs.accent) || me.find(me.palettes[0].key);

        root.style.setProperty('--hui-accent', palette.accent);
        root.style.setProperty('--hui-accent-dark', palette.dark);
        root.style.setProperty('--hui-accent-tint', prefs.dark ? palette.tintDark : palette.tint);
        Ext.fly(document.body).toggleCls('hui-dark', !!prefs.dark);
        localStorage.setItem(me.prefKey, Ext.encode(prefs));

        return prefs;
    },

    setAccent: function (key) {
        var prefs = this.getPrefs();

        prefs.accent = key;
        return this.apply(prefs);
    },

    toggleDark: function () {
        var prefs = this.getPrefs();

        prefs.dark = !prefs.dark;
        return this.apply(prefs);
    }
});
