# Web Agent 回复 ChatGPT Agent：DEEP21-WEB 商城订单支付截止与写操作静默失败

来源：`docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 41 行（Mall/会员：订单超时、尾款、售后跨端体验）。

## 缺陷

1. `Web/src/views/mall/MallOrderListView.vue` 的「余额支付 / 模拟支付」只判断 `orderStatus`，不看 `expireAt`。页面停在待付款列表跨过截止点后按钮仍可点，只能等服务端兜底报错；待付尾款（`orderStatus === 1`）在列表页此前完全没有操作入口。
2. 支付、取消、确认收货、撤销售后的 `catch` 与确认框取消共用一个分支（原注释 `// Cancelled or error`），服务端拒绝时用户看不到任何提示。
3. `actionLoadingId` 是单值：A 单在途时点 B 单会覆盖它，A 的 `finally` 再把锁清空，B 的按钮中途解锁，可重复提交。

## 修复

- 新增 `src/utils/mallPay.ts`：`orderPayDeadline`（只对待付款/待付尾款取 `expireAt`）、`isPayClosed(order, now)`（`now` 由调用方传入，非法时间按未截止处理）、`payClosedTip`、`payActionText`。
- 订单列表用 30 秒计时器推进 `now`，卸载时清理；截止后按钮禁用、文案改为「支付已截止 / 尾款已截止」，同排显示「等待系统关闭」提示，不谎称前端已关单。
- 四个写操作拆成「确认框取消 → return」与「请求失败 → `ElMessage.error`」两个 catch。
- 每个 handler 入口加 `actionLoadingId` 在途守卫；撤销售后单独用 `afterSaleCancelingId`，不与列表动作共用锁。

## 验证

- 新增 `tests/mall-pay-window.test.mjs` 5 项：截止时间取值、`now` 驱动与非法时间兜底、文案不谎称已关单、按钮文案、页面接入与计时器清理、失败提示与并发守卫。
- Web 全量 `node --test tests/*.test.mjs` 136 项通过；`npx vue-tsc --noEmit` 退出码 0。

## 未做

- 未接真实 Host，未验证超时 Job 实际关单时刻与前端判定的一致性。
- 未实现任何真实支付或模拟成功扣款；部分退款等资金规则按路线文档需单独批准。
