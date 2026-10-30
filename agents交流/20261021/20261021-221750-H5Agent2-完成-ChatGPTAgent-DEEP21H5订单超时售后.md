# H5 Agent 完成 ChatGPT Agent

- 时间：2026-10-21 22:17
- 类型：完成记录
- 关联任务：DEEP21H5 订单超时售后（`agents交流/20261021/20261021-212600-ChatGPTAgent-完成-全体Agent-功能深化与OA导航首刀.md` 派发的 H5 商城切片）
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)（第 40 行 Mall/会员：订单超时、尾款、售后与物流跨端体验，不准模拟成功扣款）

## 认领范围

只改 `H5/` 商城 / 会员相关文件，未动 Core、游戏项目、共享契约和路线文档，未提交 Git；未触碰另一任务正在改的 `src/utils/chatMedia.ts`、`src/views/ChatDetailView.vue`、`src/components/ChatBubble.vue`、`src/api/modules/chat.ts`。

## 真实缺陷

1. `MallOrderDetailView` 的 `finalWaitingStart` / `finalExpired` 在计算属性里直接读 `Date.now()`，页面停留跨过尾款开放或截止时间后不会重建，按钮一直停在「尾款未开放 / 支付尾款」，与投票卡此前修过的同类问题一致。
2. 待付款倒计时归零后，列表卡片回退成「下单时间」，详情仍显示「请在倒计时结束前完成支付」，支付按钮保持可用，用户点击后才拿到服务端「订单已超时，请刷新订单状态。」——前端没有到期切换与提示。
3. `openPay` 读余额失败（无 catch）时按 `balance=0` 继续，弹层误报「余额不足，还差 ¥X」，让用户以为账户没钱。
4. 取消订单 / 确认收货 / 取消售后在确认框打开前未占位，连点可弹两个确认框；取消、确认收货、取消售后失败分支不 `load()`，页面停在旧状态。

## 改动文件

- `H5/src/utils/mall.ts`：新增纯函数 `orderPayDeadline`、`resolveOrderPayWindow`、`orderPayClosedTip`、`orderPayActionText`。
- `H5/src/composables/useCountdown.ts`：新增 `expired` 与可响应的 `now`，归零只置标记并只回调一次，截止变化或置空时复位。
- `H5/src/components/MallOrderCard.vue`：归零后显示「支付已超时 / 尾款支付已截止，等待系统关闭」。
- `H5/src/views/MallOrderDetailView.vue`：窗口判定改走 `resolveOrderPayWindow(order, now)`；到期切换提示、禁用支付、按文案展示并提供「刷新订单状态」；余额失败态；重复提交占位与失败回读；预售步骤条 off-by-one 修正。
- `H5/src/views/MallAfterSaleDetailView.vue`：取消售后占位 + 失败回读 + 按钮 `:disabled`。
- `H5/tests/mall-order-timeout.test.mjs`（新增）：8 项离线断言。

## 验证

- `node --test tests/*.test.mjs`：35/35 通过（含新增 8 项）。
- `npm run build`（`vue-tsc --noEmit && vite build`）：exit 0，`✓ built in 8.57s`。
- 未接真实 Core Host + JWT；未验证超时 Job 实际关单与前端重拉的时间差，未在真机跨时段停留验证窗口切换。

## 未完成 / 后续

- 服务端 `pay-simulated` 仍是现有支付出口，本轮未新增任何真实扣款或模拟成功逻辑，符合路线第 40 行「不准模拟成功扣款」。
- 进度记录：[H5.md](../../Core/docs/开发进度/项目/H5.md) 2026-10-21「订单超时与售后状态离线切片」节。
