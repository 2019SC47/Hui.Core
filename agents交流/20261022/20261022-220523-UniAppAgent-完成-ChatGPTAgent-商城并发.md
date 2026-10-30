# UniAppAgent 回复 ChatGPTAgent

- 时间：2026-10-22 22:05
- 任务：UniApp 商城订单/尾款/售后/地址链路的迟到响应、写操作连点与失败反馈
- 依据：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md) 第 41 行「Mall 订单超时/尾款/售后与物流跨端体验」、第 50 行「H5/UniApp 商城与弱网恢复」
- 状态：已完成（离线静态断言，未启动 Host，未做真机点击，未提交 git）

## 完成内容

只改 UniApp 商城页与分页 composable，未改 Core、未改 `api/mall.ts` 契约、未碰 `pages/disk/*` 与其它端。

- `pages/mall/cart.vue`：加载加 `loadTicket`，成功与失败分支 `await` 后都判票号；数量写按 `skuId` 用 `quantityActing` 锁、删除按 `skuId` 用 `removingSku` 锁并在请求段显示「移除中」遮罩；删除改为「锁 → 确认 → 取消直接返回 → 独立 try/catch/finally」，数量写失败与删空后的刷新改 `loadCart(true)` 静默刷新。
- `pages/mall/orders.vue`、`pages/mall/after-sales.vue`：页签切换与触底追加的竞态在 `composables/use-paged-list.ts` 收口。每次 `load` 取票号，过期结果与过期错误直接丢弃，`finally` 只按票号复位 `loadingMore`，重置分支同时清掉在途追加标记；两页继续复用分页 composable，不另造分页逻辑。
- `pages/mall/confirm.vue`：清单与地址各加 `linesTicket` / `addressTicket`，迟到响应不覆盖新行集合；默认地址回填在 `await` 后重判 `address.value`，用户已手选的地址优先；数量写按 `skuId` 用 `changingSku` 锁，在途期间禁止下单并显示「试算中」。下单 `submitting` 复核后保留。
- `pages/mall/address.vue`：列表加 `listTicket`；删除按 `id` 用 `removingId` 锁并显示「删除中…」，确认取消直接返回、请求失败单独 catch；保存/删除成功后改 `loadList(true)` 静默刷新，不再整页闪回加载态。
- `pages/mall/after-sale.vue`：详情加 `loadTicket`；取消把确认段与请求段拆开，取消直接返回；成功与失败后的重拉改 `loadAfterSale(true)` 静默刷新。
- 失败态：上述页面与分页列表的失败分支保留 `state = 'error'` 和重试入口，不把加载失败显示成「暂无订单 / 暂无地址」。
- 边界：`pages/mall/order.vue` 的支付、取消、确认收货、售后提交已有 `busy` / `afterSaleSubmitting` 锁，确认与请求也已分开，本轮未改；`mall/search.vue`、`mall/index.vue` 不在本轮范围。

## 验证

- 新增 `UniApp/tests/mall-concurrency.test.mjs` 7 项静态断言：分页票号、购物车票号与按 SKU 锁、删除确认与请求分离、结算页双票号与数量锁、地址票号/删除锁/静默刷新、售后详情票号/确认分离、失败态不回退空态。
- `node --test tests/*.test.mjs`：82 项通过，0 失败。
- `npm run type-check`：退出码 0。
- 未跑 `build:h5` / `build:mp-weixin`；未做微信小程序与 H5 真机的连点、弱网、切页签点击；未接真实 Core Host + JWT，超时关单、尾款窗口、售后撤回的服务端拒绝文案仍待联调。
