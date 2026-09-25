Ext.define('Hui.util.Theme', {
    singleton: true,

    // 五套品牌主色，第一项是默认色并与 theme-hui 构建期色一致。切换后由 Application.scss
    // 的 CSS 变量覆盖层重着色主要强调面（页签、选中行、主按钮、焦点、菜单），
    // ExtJS classic 的主题是构建期 Sass，运行时无法逐条重编所有派生色阶。
    palettes: [{
        key: 'lan',
        name: '管理蓝',
        accent: '#1668DC',
        dark: '#1156B4',
        tint: '#E9F2FD',
        soft: '#F4F8FE'
    }, {
        key: 'qing',
        name: '深青绿',
        accent: '#17787F',
        dark: '#115C62',
        tint: '#E7F1F2',
        soft: '#F2F7F8'
    }, {
        key: 'song',
        name: '松绿',
        accent: '#1F7A4D',
        dark: '#165C39',
        tint: '#E7F2EC',
        soft: '#F2F8F4'
    }, {
        key: 'po',
        name: '琥珀',
        accent: '#B07A12',
        dark: '#8A5F0B',
        tint: '#F6EFE1',
        soft: '#FBF6EC'
    }, {
        key: 'shi',
        name: '石榴红',
        accent: '#A83232',
        dark: '#822424',
        tint: '#F6E9E9',
        soft: '#FBF2F2'
    }],

    prefKey: 'hui.accent',

    getAccentKey: function () {
        var key = sessionStorage.getItem(this.prefKey),
            found;

        if (key) {
            found = this.find(key);
            if (found) {
                return found.key;
            }
        }
        return this.palettes[0].key;
    },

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

    // 应用主色：写 CSS 变量 + body class，供覆盖层取用
    apply: function (key) {
        var palette = this.find(key) || this.find(this.palettes[0].key),
            root = document.documentElement;

        root.style.setProperty('--hui-accent', palette.accent);
        root.style.setProperty('--hui-accent-dark', palette.dark);
        root.style.setProperty('--hui-accent-tint', palette.tint);
        root.style.setProperty('--hui-accent-soft', palette.soft);
        sessionStorage.setItem(this.prefKey, palette.key);

        return palette;
    },

    getSwatchHtml: function () {
        var current = this.getAccentKey();

        return Ext.Array.map(this.palettes, function (palette) {
            return '<span class="hui-accent-dot' + (palette.key === current ? ' hui-accent-dot-active' : '') +
                '" data-accent="' + palette.key + '" style="background:' + palette.accent +
                '" title="' + palette.name + '"></span>';
        }).join('');
    }
});
