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

    /**
     * 分页列表连点查询或翻页时，先发的请求可能后回；Ext 的 onProxyLoad 不看顺序，
     * 旧响应会把新条件的数据覆盖回 store。给每次 beginload 编号，只让最后一次的响应落地。
     * 由 PagingBar 在绑定 store 时统一安装，业务页不用逐个改。
     */
    guardLoad: function (store) {
        var proxy = store.getProxy(),
            processResponse,
            token = 0;

        if (!proxy || proxy.huiLoadGuarded) {
            return;
        }
        proxy.huiLoadGuarded = true;
        processResponse = proxy.processResponse;
        store.on('beginload', function (sender, operation) {
            operation.huiLoadToken = ++token;
        });
        proxy.processResponse = function (success, operation) {
            if (operation.huiLoadToken && operation.huiLoadToken !== token) {
                return;
            }
            return processResponse.apply(this, arguments);
        };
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
     * 返回值也一律编码：备注这类是用户自由文本，原样进 DOM 等于开 HTML 注入。
     * 树列同样走这里 —— classic 的 XTemplate 对 {value} 不自动转义（实测 `{value}` 原样输出 `<b>`），
     * 编码责任本来就在 renderer 上，不存在"框架再转一次"。
     * 🔴 属性值要编码两次：浏览器解析 tdAttr 时把 data-qtip 解码一层，QuickTip 拿解码后的字符串
     * 直接 `tip.update()`（QuickTip.js:397 取属性、:456 落正文，实测 `imgCreated:1 / onerror` 执行）。
     * 只编一层的提示正文等于 HTML 注入面；编两层后正文才是用户原样的文本。
     */
    qtip: function (value, metaData) {
        var text = value === null || value === undefined ? '' : String(value);

        if (!text) {
            return value;
        }
        value = Ext.String.htmlEncode(text).replace(/\r?\n/g, ' ');
        if (text.length > 10) {
            // 追加而不是覆盖：列布局等插件可能已在 tdAttr 上写过 style
            metaData.tdAttr = (metaData.tdAttr ? metaData.tdAttr + ' ' : '') +
                              'data-qtip="' + Ext.String.htmlEncode(value) + '"';
        }
        return value;
    },

    /**
     * 给"已经自带 renderer"的长文本列补悬浮提示：只包一层，单元格显示内容一点不变，额外挂 data-qtip。
     * 这类列不能直接换成 qtip —— 它们的返回值是 htmlEncode 过的文本再拼 <span> 前后缀
     * （置顶标、副行文字、'—' 占位），套 qtip 会把标签再编码一次，提示里就是一串 &lt;span&gt;。
     * 先剥标签是安全的：用户文本里的尖括号在进 renderer 之前已被编码成 &lt;，拼不出真标签。
     */
    qtipOf: function (renderer) {
        return function (value, metaData) {
            var html = renderer ? renderer.apply(this, arguments) : value,
                text = String(html === null || html === undefined ? '' : html)
                    .replace(/<[^>]*>/g, '')
                    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
                    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
                    .replace(/&amp;/g, '&');

            if (text.length > 10) {
                // 与 qtip 同一口径：属性值编两层，解码一层之后正文仍是纯文本
                text = Ext.String.htmlEncode(Ext.String.htmlEncode(text).replace(/\r?\n/g, ' '));
                metaData.tdAttr = (metaData.tdAttr ? metaData.tdAttr + ' ' : '') +
                                  'data-qtip="' + text + '"';
            }
            return html;
        };
    },

    /**
     * 一次 POST 打批量端点。入参只有 ids，不要在前端拆状态字段造第二个端点。
     * options: { grid, url, label, prompt, idField, reload, confirmText }
     * 出参照 Core 的批量计数（requestedCount/successCount/unchangedCount/missingCount/missingIds）：
     * 三类合计等于 requestedCount，缺失对象不阻断正常对象，所以计数要原样报给用户，别只说"成功"。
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

        function post() {
            Hui.util.Api.request({
                url: options.url,
                method: 'POST',
                data: { ids: ids }
            }).then(function (result) {
                var text = '已' + label + ' ' + ((result && result.successCount) || 0) + ' 项';

                if (result && result.unchangedCount) {
                    text += '，' + result.unchangedCount + ' 项本来就是该状态';
                }
                if (result && result.missingCount) {
                    text += '，' + result.missingCount + ' 项已不存在';
                }
                Ext.toast(text);
                return options.reload();
            }).catch(function (error) {
                // 400 是整批拒绝（越界、注销账号混入、本人或有效管理员混入），403 是缺独立权限：
                // 两种都必须保留已选行并把后端原文读给用户，不能静默清选择或改成逐条重试。
                if (error.status === 400 || error.status === 403) {
                    Ext.Msg.alert(label + '未执行', error.title || ('服务端拒绝了本次操作 (' + error.status + ')'));
                    return;
                }
                Ext.toast(error.title || label + '失败 (' + error.status + ')');
            });
        }

        if (options.confirmText) {
            Ext.Msg.confirm(options.label + '确认', options.confirmText(ids.length), function (choice) {
                if (choice === 'yes') {
                    post();
                }
            });
            return;
        }
        post();
    }
});
