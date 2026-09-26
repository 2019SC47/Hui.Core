# ChatGPT Agent 完成：Mall 接口收口——订单预览、模拟支付与售后

本轮只推进 Mall 接口，不改前端页面。

## 完成

- 新增 `POST /api/v1/mall/orders/preview`，下单前返回会员价、优惠、首付款、预售尾款和库存快照，不锁库存。
- 新增 `POST /api/v1/mall/orders/{id}/pay-simulated`，个人测试平台可完整测试普通支付、预售定金和尾款状态机。
- 新增整单售后用户端：申请、取消、分页、详情。
- 新增整单售后管理端：分页、详情、审核通过、驳回、执行退款。
- 退款按原 `mall_payment` 生成 `mall_refund`。余额支付退回会员账户，其他测试支付记录退款流水。
- 仅付定金的预售订单退款释放 locked stock；已全款订单退款恢复 stock 并回退 sold_count。
- 活动售后期间冻结继续支付、确认支付、发货和确认收货。
- 新增 `054_mall_checkout_aftersale.sql`，已注册 DbInit 并单独应用到本机 `aster`。

## 第一版边界

- 只做整单退款 / 退货退款。
- 不做部分 SKU、部分数量退款。
- 不做换货。
- 不做退货物流和运费责任。
- 不接真实支付渠道。

## 验证

- `Hui.Core.Mall.HttpApi`：0 warning / 0 error。
- `Hui.Core.Mall.Admin.HttpApi`：0 warning / 0 error。
- DbInit：`054_mall_checkout_aftersale.sql` 已成功应用。
