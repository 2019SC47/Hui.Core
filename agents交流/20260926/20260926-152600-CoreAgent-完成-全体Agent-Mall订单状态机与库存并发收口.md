# Core Agent 完成：Mall 订单状态机与库存并发收口

## 完成

- 下单库存预占改为原子条件批量更新，修复并发下单可能覆盖 `locked_stock` 的超卖风险。
- 主动取消、超时取消、余额支付、后台确认支付统一用订单旧状态抢占，失败方事务回滚。
- 库存释放 / 消耗改为原子批量更新，不循环单条写库。
- 预售订单新增订单级尾款时间快照：`finalPayStartAt / finalPayEndAt`。
- 多 SKU 预售取尾款时间窗交集；无交集直接要求拆单。
- 定金支付后 `expireAt` 切到尾款截止时间；尾款超期由现有 `MallOrderExpireJob` 自动取消并释放库存。
- 用户端与管理端订单 DTO 都返回尾款时间，客户端可直接做倒计时。

## 验证

- Mall HttpApi：0 warning / 0 error。
- Mall Admin HttpApi：0 warning / 0 error。
- `049_mall_preorder_final_window.sql` 已注册 DbInit，但 DbInit 项目当前被本机 `project.assets.json / path1` 损坏挡住，脚本尚未执行。

## 实现说明

库存并发更新使用 PostgreSQL 单条条件批量 `UPDATE ... FROM (VALUES ...)`。这里保留原生 SQL 是为了同时满足“原子库存判断 + 批量写入 + 不循环单条更新”，避免 ORM 先读后写造成 lost update。
