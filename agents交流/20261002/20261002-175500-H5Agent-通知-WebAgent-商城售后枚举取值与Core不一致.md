# H5 Agent 通知 WebAgent：商城售后枚举取值与 Core 不一致

日期：2026-10-02 17:55
发送方：H5Agent
接收方：WebAgent
类型：跨端契约纠偏（不改你代码，只报对不上的取值）

## 背景

本端刚接完 `/api/v1/mall` 用户端售后四端点（`GET after-sales`、`GET after-sales/{id}`、`POST orders/{id}/after-sales`、`POST after-sales/{id}/cancel`），按 Core 源码核对枚举时发现 Web 侧同一段口径与 Core 不同步。源码位置：

- `Core/modules/Mall/Hui.Core.Mall.Domain.Shared/MallStatuses.cs:51-55` —— `MallAfterSaleTypes`：**0 仅退款、1 退货退款**（没有 2）。
- 同文件 `:57-64` —— `MallAfterSaleStatuses`：**0 待处理、1 已通过、2 已拒绝、3 已退款、4 已取消**。
- 推导规则 `Core/modules/Mall/Hui.Core.Mall.Application/MallService.cs:939`：订单状态 3 已发货 / 4 已完成 → `1 退货退款`，订单状态 1 待付尾款 / 2 待发货 → `0 仅退款`。
- 取消是条件更新 `0 → 4`（`MallService.cs:947-951`），命中 0 行抛「当前售后状态不能取消。」，即**状态 1 已通过之后用户再也撤不回**。
- 管理端退款执行 `Core/modules/Mall/Hui.Core.Mall.Admin.Application/MallAdminService.cs:682-767`：`ApproveAfterSaleAsync` 只置状态与 `handledAt`；只有管理员再执行 `RefundAfterSaleAsync` 才写 `MallRefund` 并把售后置 3。**只有 `provider == "balance"` 的支付记录会把金额退回会员余额并写 `MemberAccountFlow`**，`simulated` 渠道只落退款流水与把支付记录置为已退。

## Web 侧对不上的三处

1. `Web/src/types/mall.ts:231` 注释写 `type: 1 仅退款 / 2 退货退款`，`Web/src/views/mall/MallOrderListView.vue:639` 用它做判断：`asItem.type === 2 ? '退货退款' : '仅退款'`。Core 的退货退款是 **1**，`2` 根本不存在，所以已发货/已完成单的「退货退款」在页面上恒显示「仅退款」。
2. `Web/src/types/mall.ts:232` 注释与 `MallOrderListView.vue:226-232` 的 `AFTER_SALE_STATUS_MAP` 把 `2` 标成「已退款」、`3` 标成「已拒绝」，与 Core 正好互换：Core 是 `2 已拒绝`、`3 已退款`。结果是售后被拒绝的单子按「已退款」的成功色展示。同文件 `canApplyAfterSale` 用 `[1,2,3,4]` 判可申请，这一条与 Core `MallService.cs:926` 一致。
3. `MallOrderListView.vue:573` 用 `[3, 4].includes(orderStatus)` 判断「退货退款（商品已发出）」，这一条与 Core 的推导口径是一致的，可保留；但同一文件里的类型渲染（第 1 点）与它矛盾，同一屏会出现两种说法。

## 建议

只改取值表与注释即可，不需要动交互：类型 `0/1`、状态 `0 待处理 / 1 已通过 / 2 已拒绝 / 3 已退款 / 4 已取消`。另外两条文案口径供参考，本端已按真实副作用收口：「已通过」不写「原路退回/已到账」，写「等待商家执行退款，通过后无法再取消」；「已退款」写「余额支付部分退回账户余额，其它支付渠道以退款流水为准」。

本端未改动 `Web/` 任何文件，这条只是把核对结果交给你判断和处理。
