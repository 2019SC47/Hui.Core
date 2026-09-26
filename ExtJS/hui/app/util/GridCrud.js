/**
 * 行内编辑表格的三件公共动作：插空行、串行 POST 保存、串行 DELETE 删除。
 * 形态照 ESMS_CP `app/util/GridUtil.js` 的 insertRow/saveRows/deleteRows，但请求语义换成 Core 契约：
 * 老版保存走 `.csx?tag=` 的 GET、删除一次带 `ids=1,2,3`，这里只能 POST `.../save` 与 DELETE `.../{id}` 一次一条，
 * 所以脏行按顺序串起来发，避免并发写同一棵树或同一唯一键时互相看不到。
 */
Ext.define('Hui.util.GridCrud', {
    alternateClassName: 'GridCrud',
    singleton: true,

    requires: ['Hui.util.Api'],

    // defaults 只写业务字段，新行的 id 一律由这里置空
    insertRow: function (grid, defaults) {
        var record = grid.getStore().insert(0, Ext.apply({ id: null }, defaults))[0];

        // 参照 GU.insertRow：只插入并滚到顶部，clicksToEdit 1 让单击即进入编辑
        grid.scrollTo(0, 0);
        return record;
    },

    /**
     * 表格行上要发给服务端的真实主键。
     * 客户端新行即使插入时给了 id: null，Ext 也会立刻补一个占位 id（形如 extModel90-11），
     * 直接 get('id') 会把假主键当成更新发出去，Core 侧一律 400/404。
     */
    idOf: function (record, idField) {
        return record.phantom ? null : record.get(idField || 'id');
    },

    /**
     * options: { grid, url, buildPayload, button, reload, validate, label }
     * validate 返回一段要 toast 的文案表示这一行不合格，跳过不发；label 用于拼成功与失败提示。
     */
    saveRows: function (options) {
        var me = this,
            label = options.label || '数据',
            payloads = [];

        Ext.each(options.grid.getStore().getModifiedRecords(), function (record) {
            var payload = options.buildPayload(record),
                invalid = options.validate ? options.validate(payload) : null;

            if (invalid) {
                Ext.toast(invalid);
                return;
            }
            payloads.push(payload);
        });

        if (!payloads.length) {
            Ext.toast('没有待保存的修改');
            return;
        }
        options.button.setDisabled(true).setText('保存中...');
        me.serial(payloads, function (payload) {
            return Hui.util.Api.request({
                url: options.url,
                method: 'POST',
                data: payload
            });
        }).then(function () {
            Ext.toast('已保存 ' + payloads.length + ' 项' + label);
            return options.reload();
        }).catch(function (error) {
            Ext.toast(error.title || label + '保存失败 (' + error.status + ')');
        }).then(function () {
            options.button.setDisabled(false).setText('保存');
        });
    },

    /**
     * options: { grid, url, label, reload, idField, title, prompt, confirmText }
     * confirmText 是带 {0}（待删除的落库行数）的字符串，或直接给一个按待删记录拼文案的函数。
     */
    deleteRows: function (options) {
        var me = this,
            label = options.label || '数据',
            idField = options.idField || 'id',
            selected = options.grid.getSelectionModel().getSelection(),
            saved = [];

        if (!selected.length) {
            Ext.toast(options.prompt || '先勾选要删除的' + label);
            return;
        }
        // 参照 GU.deleteRows：没落库的新行直接从表里抹掉，不发 DELETE
        Ext.each(selected, function (record) {
            if (me.idOf(record, idField)) {
                saved.push(record);
            } else {
                options.grid.getStore().remove(record);
            }
        });
        if (!saved.length) {
            return;
        }
        Ext.Msg.confirm(options.title || '删除' + label,
            Ext.isFunction(options.confirmText)
                ? options.confirmText(saved)
                : Ext.String.format(options.confirmText, saved.length),
            function (choice) {
                if (choice !== 'yes') {
                    return;
                }
                me.serial(saved, function (record) {
                    return Hui.util.Api.request({
                        url: options.url + '/' + me.idOf(record, idField),
                        method: 'DELETE'
                    });
                }).then(function () {
                    Ext.toast('已删除');
                    return options.reload();
                }).catch(function (error) {
                    Ext.toast(error.title || '删除失败 (' + error.status + ')');
                });
            });
    },

    // 一次一条地串起来发，任何一条失败就停在这里，由调用方 toast 后端原文
    serial: function (items, worker) {
        var chain = Ext.Promise.resolve();

        Ext.each(items, function (item) {
            chain = chain.then(function () {
                return worker(item);
            });
        });
        return chain;
    }
});
