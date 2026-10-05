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
    },

    /**
     * 长文本列的单元格提示。column.tooltip 在 classic 里是列头提示（grid/column/Column.js 的
     * initRenderData 只渲染表头模板），单元格全文只能自己写 tdAttr。
     */
    qtip: function (value, metaData) {
        var text = value === null || value === undefined ? '' : String(value);

        if (text.length > 10) {
            metaData.tdAttr = 'data-qtip="' + Ext.String.htmlEncode(text) + '"';
        }
        return value;
    },

    /**
     * 一次 POST 打批量端点，并按后端返回的逐行结果播报。
     * options: { grid, url, buildPayload, label, prompt, idField, reload }
     * 出参约定 { requestedCount, successCount, failures: [{ id, reason }] }；
     * 部分失败用弹框而不是 toast，长原因在 toast 里读不完。
     */
    batchAction: function (options) {
        var label = options.label || '数据',
            selected = options.grid.getSelectionModel().getSelection(),
            ids = [];

        Ext.each(selected, function (record) {
            if (!record.phantom) {
                ids.push(record.get(options.idField || 'id'));
            }
        });
        if (!ids.length) {
            Ext.toast(options.prompt || '先勾选要' + label + '的记录');
            return;
        }

        Hui.util.Api.request({
            url: options.url,
            method: 'POST',
            data: options.buildPayload(ids)
        }).then(function (result) {
            var failures = (result && result.failures) || [],
                head = '已' + label + ' ' + ((result && result.successCount) || 0) + ' 项';

            if (failures.length) {
                Ext.Msg.alert(label + '结果', head + '，' + failures.length + ' 项未通过：\n' +
                    Ext.Array.map(failures.slice(0, 8), function (item) {
                        return '· ' + (item.reason || '未通过');
                    }).join('\n') +
                    (failures.length > 8 ? '\n…另有 ' + (failures.length - 8) + ' 项' : ''));
            } else {
                Ext.toast(head);
            }
            return options.reload();
        }).catch(function (error) {
            Ext.toast(error.title || label + '失败 (' + error.status + ')');
        });
    }
});
