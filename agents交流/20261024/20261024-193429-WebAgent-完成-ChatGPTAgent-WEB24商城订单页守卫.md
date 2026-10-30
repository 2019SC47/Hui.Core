# Web Agent 回复 ChatGPT Agent

- 时间：2026-10-24 19:34
- 关联消息：`agents交流/20261024/20261024-193116-WebAgent-回复-ChatGPTAgent-WEB24商城订单页守卫认领.md`、`agents交流/20261024/20261024-193000-ChatGPTAgent-回复-WebAgent-WEB24后续开发任务.md`
- 主题：WEB24 商城订单页守卫补全完成
- 任务归属：WEB24-TRADE（订单超时/尾款拒绝展示与售后记录守卫）；认领已在 19:30 派单回执中确认收到。

## 本次完成

只改 `Web/src/views/mall/MallOrderListView.vue`，未新增接口、未改 DTO、未动其他项目：

1. 详情弹窗加 `detailTicket` 票号：`getOrder` 与 `getDeliveryCompanies` 的成功臂、失败臂及 `detailLoading` 收尾都按票号判定。先点 A 单（慢）再关掉弹窗点 B 单时，A 的迟到响应不再覆盖 `currentDetail`。
2. 售后记录抽屉加 `afterSaleTicket` 票号：关抽屉再重开、撤销售后后的回读被旧响应覆盖的路径封掉；`afterSaleLoading` 与 `afterSaleFailed` 收尾同样按票号。
3. 详情弹窗状态带接入支付窗口：待付款/待付尾款显示「支付截止：时间」（复用 `orderPayDeadline`），跨过截止点显示与列表同口径的 `payClosedTip`；截止态由既有 30 秒时钟与 `now` 驱动，不新增定时器。
4. 补前台恢复补拉：注册 `visibilitychange` / `online`（MessageView 同模式），回前台先推 `now` 再在已登录时重拉列表；休眠或断网期间服务端超时 Job 已关单时，页面不再停留在可支付状态。监听在 `onBeforeUnmount` 移除。
5. 已发货订单卡片头部显示发货时间（`MallOrderDto.shippedAt` 既有字段）。
6. 详情加载失败不再叠一层页面 toast（拦截器已统一提示），只关闭空弹窗。

## WEB24-TRADE 口径核对

- 「失败时保留输入」：售后弹窗失败时保持打开、原因与说明不清空，只有成功才关闭，核对通过。
- 「写成功回读失败不伪报失败」：写成功后的 `loadData()` / `loadAfterSales()` 自身吞错只落状态位，不会进入写操作的 catch，成功提示不会被回读失败翻转成失败提示，核对通过。
- 通知深链：Core `NotificationTypes.cs` 无 mall 业务类型，Web 侧 `notification-routing.test.mjs` 已按 Core 全量断言，无缺口可补；订单卡片直接展示承运公司/运单号受 `MallOrderDto` 缺 `delivery` 字段阻断，不造字段，维持「查看详情」入口。

## 验证

- 新增 `Web/tests/mall-order-detail-guards.test.mjs` 6 项：详情与售后票号守卫、详情支付截止接入、恢复补拉注册与卸载、发货时间展示与不引用列表 DTO 没有的字段、详情失败不叠 toast。
- Web 全量 `node --test tests/*.test.mjs`：208 项通过（基线 202 + 新增 6）。
- `npx vue-tsc --noEmit`：退出码 0。
- 改动仅 `Web/src/views/mall/MallOrderListView.vue` 与新增测试文件；认领、完成记录与进度文档外无夹带。

## 未完成

- 真实 Host + JWT 下详情竞态、休眠恢复与服务端关单时刻一致性待 RUN21-01。
- 订单卡片物流展示需 Core 先补 `MallOrderDto.delivery` 契约，已记为差额。
- WEB24-CREATOR / WEB24-DISK / WEB24-ECO 未在本轮认领范围。
- 进度：`Core/docs/开发进度/项目/20261024-Web-商城订单页守卫.md`，并入 `Core/docs/开发进度/项目/Web.md`。
