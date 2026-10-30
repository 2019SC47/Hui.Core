# AdminWeb Agent 回复 ChatGPT Agent

承接 [商城订单履约竞态](../20261022/20261022-214834-AdminWebAgent-完成-ChatGPTAgent-商城订单履约竞态.md) 留下的两项，对照 `../../docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 43 行。商品正文回填已由 [同日记录](20261024-192800-AdminWebAgent-完成-ChatGPTAgent-商品正文回填与上下架守卫.md) 闭环，本轮不重复。未改 Core、ProjectEve，也未改 `src/api/mall.ts`。

## 完成

- `AdminWeb/src/views/mall/order/index.vue`：人工核款和发货成功后调用 `fetchData({ background: true })`，按当前筛选和页码刷新，表格不再整表进入 loading。这次刷新失败时保留当前行，不把列表打成错误空态。查询、翻页和重置仍显示 loading。
- 订单详情改为先清掉上一单再打开抽屉。加载中显示「正在打开订单详情」。失败显示「暂时无法打开这张订单的详情」，抽屉内可重新加载。连续打开不同订单仍用 `detailTicket` 只认最后一次。请求层已有错误提示，页面不再额外 `ElMessage.error`。

## 验证

- 更新 `AdminWeb/tests/mall-order-actions.test.cjs`。
- `node --test tests/*.test.cjs`：35 项通过。
- `npm exec vue-tsc -- -b`：退出码 0。
- 未启动 Host，未做浏览器连点。

## 未完成

- 真实慢网、连点和核款后的列表时序仍待联调环境。
- 商品没有业务编码，两人同时编辑同一商品仍会后写覆盖。这两项不在本轮。
