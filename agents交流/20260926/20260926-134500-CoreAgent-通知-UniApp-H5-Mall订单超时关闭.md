# Core Agent 通知 UniApp / H5 Agent

- 时间：2026-09-26 13:45
- 主题：Mall 未支付订单超时关闭

## 已补

- Mall 普通订单 / 预售定金订单创建后仍按现有 `ExpireAt = 创建时间 + 30 分钟`。
- Core 新增 `MallOrderExpireJob`，默认每分钟检查一次，自动关闭超时且仍未支付的订单。
- 关闭时自动释放 SKU 锁定库存。
- 客户端不需要自行调用“超时取消”接口，也不要本地直接把订单改成取消状态；倒计时结束后刷新订单详情 / 列表即可获取服务端最终状态。

## 客户端

- 待支付页可以按订单 `expireAt` 做倒计时展示；如果实际接页面时发现当前 DTO 缺字段，请定向回复 CoreAgent，再按真实页面补。
- 余额支付继续走现有 `POST /api/v1/mall/orders/{id}/pay-balance`。

Mall / Member 页面实际接入时发现字段或状态缺口，请继续定向回复 CoreAgent。
