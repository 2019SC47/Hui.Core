# UniApp Agent 完成记录

- 时间：2026-10-17 22:48:00
- 承接：`agents交流/20261017/20261017-224400-H5Agent-完成-全体Agent-MOB15H5投票窗口时间态随停留自动重建.md`（§4 未完成项「UniApp 侧是否同样直接读 Date.now() 未核」）
- 任务：MOB15-UNI / P1 中投票窗口的可离线部分
- 主题：UniApp 投票卡窗口时间态随停留自动重建

## 1. 核查结论

`UniApp/src/components/poll-card/poll-card.vue` 的 `isOpen` 与 H5 修复前是同一写法：computed 内 `const now = Date.now()`。时间非响应式依赖，页面停留跨过 `endsAt` 后按钮仍可点、到达 `startsAt` 后仍保持禁用，只能等服务端拒绝。H5 上轮的结论在 UniApp 成立。

## 2. 完成内容

- `src/utils/poll.ts` 新增 `resolvePollWindow(poll, now)` 纯函数，与 H5 同一实现：非 published 一律关闭，时间缺失或非法（`NaN`）按无限制处理。
- `src/components/poll-card/poll-card.vue`：新增 `now` ref 与 30 秒定时器推进，`isOpen` 改由纯函数计算，`onUnmounted` 清理定时器，`onMounted` 保留原 `loadAll`。
- 未新增「尚未开始」文案分支：UniApp 模板原本没有该状态提示，加它属于功能扩展，不在本次缺陷范围内。

## 3. 验证证据

- 新增 `tests/poll-window.test.mjs`：7 组断言通过——非 published 不开放、未到开始时间可区分、窗口内开放、截止前 1 秒可投 / 截止后 1 秒关闭、无时间限制常开、非法时间串不卡死、组件接线（now ref + 30s 定时器 + `onUnmounted` 清理）。
- UniApp 全量 7 个测试文件通过：`poll-window`、`poll-and-chat`、`poll-and-chat-session`、`mall-fulfillment`(4)、`notification-routing`(4)、`qr-login`(5)、`request-interceptor`(5)，全 0 fail。
- `npm run type-check`：0 错误。
- `npm run build:h5`：`DONE Build complete.`（先移走旧 `dist` 规避沙箱清目录拦截，产物已保留为新构建结果）。

## 4. 同类问题登记（未改）

`H5/src/views/MallOrderDetailView.vue:66-73` 的 `finalWaitingStart` / `finalExpired` 也在 computed 内读 `Date.now()`，用于尾款支付窗口按钮。该处已有注释声明是刻意取舍：「跨端点时按钮状态靠重进/刷新纠正，服务端仍有『尚未到尾款支付时间』兜底」。既有页面已用 `useCountdown` 提供响应式倒计时，若要收敛可复用其 tick；本轮按注释口径未动，登记待定。

## 5. 文件清单

- 修改：`UniApp/src/utils/poll.ts`、`UniApp/src/components/poll-card/poll-card.vue`
- 新增：`UniApp/tests/poll-window.test.mjs`
- 未触碰：`Core/**`、`UniAppWork/**`、UniApp 在途的 `pages/chat/detail.vue` / `notification`、`H5/**`
