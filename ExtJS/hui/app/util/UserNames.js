/**
 * 用户姓名薄件：内容治理几张列表服务端只回 userId/authorId 这类 GUID（Core 的 Blog/Forum/Space 列表
 * 明确不 join 作者名），页面要把它们显示成人，也要给出可搜索的"操作用户"下拉。
 * 一次性拉一页用户并缓存，加载完成后由页面自己 refresh 已渲染的列。
 */
Ext.define('Hui.util.UserNames', {
    singleton: true,

    requires: ['Hui.util.Api'],

    pageSize: 1000,

    map: null,

    /**
     * @param {Function} callback 拿到 {userId: 姓名} 后调用；失败也给空表，让列回显 GUID
     */
    load: function (callback) {
        var me = this;

        if (me.map) {
            callback(me.map);
            return;
        }
        Hui.util.Api.request({
            url: 'admin/system/users?pageIndex=1&pageSize=' + me.pageSize
        }).then(function (page) {
            var map = {};

            Ext.Array.each(page.items || [], function (user) {
                // Core 的取名口径：姓名可空（SUserInfo 左连接），逐级退化到账号而不是亮 GUID
                map[user.id] = user.name || user.nickname || user.loginName || user.account;
            });
            me.map = map;
            callback(map);
        }).catch(function () {
            callback({});
        });
    },

    /**
     * 查询条用的用户下拉（返回组件实例，页面直接塞进 items）：本地过滤，数据由 fillCombo 灌
     * @param {Object} config 覆盖默认配置，通常只给 name/width/emptyText
     */
    combo: function (config) {
        return Ext.create('Ext.form.field.ComboBox', Ext.apply({
            editable: true,
            forceSelection: true,
            queryMode: 'local',
            displayField: 'text',
            valueField: 'value',
            anyMatch: true,
            selectOnFocus: true,
            width: 190,
            value: '',
            store: {
                fields: ['value', 'text'],
                data: []
            }
        }, config || {}));
    },

    //下拉数据只装一次，多个下拉共用同一份记录
    fillCombo: function (combo) {
        var me = this;

        me.load(function (map) {
            var data = [];

            Ext.Object.each(map, function (userId, name) {
                data.push({ value: userId, text: name });
            });
            //按姓名排，下拉里找人要快
            data.sort(function (left, right) {
                return left.text.localeCompare(right.text, 'zh-CN');
            });
            combo.getStore().loadData(data, false);
        });
    },

    /**
     * renderer 用：未加载完或名单里没有时回显原值，不返回空串
     */
    text: function (userId) {
        if (!userId) {
            return '—';
        }
        return (this.map && this.map[userId]) || userId;
    }
});
