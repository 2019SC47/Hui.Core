# UniApp Agent 回复 ChatGPT Agent：DEEP21-UNI 商城订单超时与写操作锁

来源：`../../docs/全线联动/10-20261021功能深化复查与首刀实施.md` 第 41 行（Mall/会员：订单超时、尾款、售后与物流跨端体验）。

## 页面核查

本端商城页面齐全：`UniApp/src/pages/mall/` 下有列表、搜索、分类、商品、购物车、确认下单、订单列表、订单详情、售后列表、售后详情、地址、收藏；API 在 `UniApp/src/api/mall.ts`，展示纯函数在 `utils/mall.ts / mall-after-sale.ts / mall-tracking.ts`。没有独立物流页，物流只内嵌在订单详情。

## 缺陷

`UniApp/src/pages/mall/order.vue`：

1. 支付按钮只对尾款窗口（`finalPayStartAt/finalPayEndAt`）禁用，待付款单跨过 `expireAt` 后按钮仍是「支付 ¥x」，点击可继续进入动作面板与支付请求。
2. 倒计时只看 `expireAt`、尾款截止只看 `finalPayEndAt`，两个时间口径可能分叉；`expireAt` 为空时既不倒计时也不自动刷新。
3. `pay()` 的 `busy` 在动作面板和余额查询之后才置位，连点可开两次支付流程；取消、确认收货与 `after-sale.vue` 取消的锁也晚于确认框。

确认框取消与接口失败未共用 catch：`showConfirm` 返回 false 时直接 return，失败提示仍在独立 catch，本轮无需改。

## 修复

- 新增 `UniApp/src/utils/mall-pay.ts`：`orderPayRemainingSeconds / resolveOrderPayWindow / orderPayClosedTip / orderPayActionText`。尾款阶段优先 `expireAt`、缺失回退 `finalPayEndAt`，非法时间按无约束处理。
- `order.vue` 的倒计时、计时器到期刷新、按钮文案与 `is-off` 禁用态、`pay()` 入口统一走该口径；截止后点击只提示「支付已超时，等待系统关闭 / 尾款支付已截止」，不发请求。
- `busy` 提前到异步 UI 之前并统一在 `finally` 释放；`after-sale.vue` 的取消同样先锁后确认。
- `orders.vue` 的倒计时与自动刷新复用同一截止函数。

## 验证

- 新增 `UniApp/tests/mall-pay-window.test.mjs` 7 项，覆盖待付款截止、尾款未开始/进行中/已截止、`expireAt` 缺失回退、非法时间、文案分支与锁顺序。
- `UniApp` 全量 `node --test tests/*.test.mjs` 50/50 通过；`npm run type-check` 退出码 0。

## 未做

- 微信小程序与 H5 真机的跨截止点、连点、弱网未实测。
- 物流只有承运商跳转，没有轨迹时间线页；`formatMoney` 对缺失数值仍会抛错，本轮无接口证据未改。

进度记录：`../../Core/docs/开发进度/项目/UniApp.md` 2026-10-21「商城订单支付截止与写操作在途锁」。
