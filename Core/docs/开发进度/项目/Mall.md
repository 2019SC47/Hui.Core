# Mall 项目进度

定位：社区衍生商城，第一版覆盖商品、SKU、购物车、收藏、地址、普通/预售订单、支付记录和发货。

## 2026-09-26 第一阶段

- [x] Core Mall 模块骨架，用户端 / 管理端 API 分层。
- [x] 商城基础表与 DbInit 注册，SQL 为 `039_mall.sql`。
- [x] 用户端分类、IP、商品、购物车、收藏、地址、订单接口。
- [x] 普通商品与预售商品下单，订单快照与库存锁定 / 释放。
- [x] 管理端分类、IP、商品、SKU、订单、人工支付确认、发货接口。
- [x] Host 接入与 API 约定文档更新。
- [ ] 编译验证：当前本机 `dotnet restore` / `dotnet nuget locals` 均报 `Value cannot be null. (Parameter 'path1')`，NuGet 环境恢复后补一次 Host build。

第一版支付支持用户余额支付和后台人工确认，支付记录统一写 `mall_payment`。后续接微信支付时复用现有订单与支付表，不改交易主模型。

## 2026-09-26 会员资产与商城权益

- [x] 新增 `member_account / member_account_flow`，支持余额、积分和资产流水。
- [x] 签到积分按普通会员 / 超级会员配置发放，成长值与积分保持分离。
- [x] 商品列表、详情、购物车返回会员价与折扣率。
- [x] 订单保存会员类型、折扣率、原价、优惠金额与订单行会员价快照。
- [x] 普通商品按会员折扣结算；预售商品定金不打折，优惠落在尾款。
- [x] 新增余额支付，余额扣减、资产流水、支付记录和订单状态同事务。
- [x] 管理端会员列表返回余额、积分，并支持后台调整余额 / 积分。
- [x] SQL 为 `041_member_account_mall_benefit.sql`，已注册 DbInit。
- [x] Mall 用户端 / 管理端 HttpApi 已完成针对性编译，0 warning / 0 error。

## 2026-09-26 订单状态机与库存并发收口

- [x] 下单锁库存改为 PostgreSQL 条件批量更新，避免并发下单读旧值后覆盖 `locked_stock` 导致超卖。
- [x] 主动取消、超时取消、余额支付、后台确认支付统一使用订单旧状态条件抢占，失败方整笔事务回滚。
- [x] 库存释放 / 消耗使用原子批量更新，不循环单条写库；同 SKU 多订单并发不会覆盖库存值。
- [x] 发货增加订单状态条件更新，避免并发发货出现物流信息与订单状态半成功。
- [x] 预售订单下单时快照尾款时间窗；多 SKU 取时间窗交集，无交集拒绝合并下单。
- [x] 定金支付后 `ExpireAt` 切到尾款截止时间；未到开始时间不能付尾款，超过截止时间由超时任务取消并释放锁定库存。
- [x] 订单 DTO 返回 `expireAt / finalPayStartAt / finalPayEndAt`，客户端可直接展示定金 / 尾款倒计时。
- [ ] `049_mall_preorder_final_window.sql` 已注册 DbInit，但本机 DbInit 的 `project.assets.json / path1` 损坏，当前尚未落库。Mall 两套 HttpApi 编译均已通过。

积分抵现、消费返积分暂未加入。

## 2026-09-26 商城接口收口第一轮

- [x] 新增订单确认预览 `POST /api/v1/mall/orders/preview`：校验库存、普通/预售混单、会员价、定金/尾款和尾款时间窗；不锁库存、不落订单。
- [x] 新增测试平台模拟支付 `POST /api/v1/mall/orders/{id}/pay-simulated`，复用现有普通订单 / 预售定金 / 尾款状态机并写 `mall_payment(provider=simulated)`。
- [x] 新增整单售后：用户申请、取消、分页、详情；管理端分页、详情、审核通过、驳回、执行退款。
- [x] 退款按原支付记录拆分生成 `mall_refund`。余额支付退回会员余额并写资产流水；模拟 / 人工支付只记录退款流水。
- [x] 预售只付定金退款释放锁定库存；已全款订单退款恢复实际库存和 SKU 销量。
- [x] 售后待审核 / 已通过期间冻结继续支付、后台确认支付、发货和确认收货。
- [x] 订单 DTO 增加 `refundedAmount / afterSaleType / afterSaleStatus`；订单状态增加 `Refunded=6`，支付状态增加 `Refunded=3`。
- [x] SQL `054_mall_checkout_aftersale.sql` 已注册 DbInit，并已单独执行到本机 `aster`。
- [x] Mall 用户端 / 管理端 HttpApi 均编译通过，0 warning / 0 error。

第一版售后不做部分 SKU、部分数量、换货、退货物流和运费责任。后续先做客户端页面，再根据真实交互决定是否继续扩展。

## 2026-09-26 商城基础资料与接口收口

- [x] 新增国家基础资料 `mall_country`，支持国家编码、名称、国际区号、排序和启停。
- [x] 新增三级行政区划 `mall_region`，一张树表覆盖省/州 → 市 → 区县，不拆三张表。
- [x] 新增物流公司 `mall_delivery_company`，支持编码、名称、官网、物流查询模板、排序和启停。
- [x] 用户端新增 `GET /mall/countries`、`GET /mall/regions`、`GET /mall/delivery-companies`。
- [x] 管理端新增国家、行政区划、物流公司查询 / 保存 / 删除接口。
- [x] 收货地址支持 `countryId / provinceRegionId / cityRegionId / districtRegionId`，服务端校验三级父子关系并保存名称快照；旧客户端继续传省市区文本兼容。
- [x] 发货支持 `deliveryCompanyId`，同时继续兼容直接传物流公司名称。
- [x] SQL 为 `055_mall_base_data.sql`，已注册 DbInit；内置中国 / 美国 / 日本 / 韩国及顺丰、京东、中通、圆通、申通、韵达、EMS 基础数据。行政区划不在迁移脚本中硬塞全国数据，后续按需导入。
- [x] Mall 用户端 HttpApi 针对性编译通过，0 warning / 0 error。
- [ ] Mall 管理端 HttpApi 与 DbInit 本轮验证被当前 MCP NuGet `Value cannot be null. (Parameter 'path1')` 环境问题阻塞；源码已完成静态核对，待环境恢复后补一次编译与 `055` 单独落库。

商城第一版后端接口至此基本收口。当前不继续增加币种、仓库、商户、支付渠道和运费模板等主数据；商城仍按单平台自营、单币种、SKU 库存模型运行。下一步优先由客户端消费现有接口，再根据真实页面缺口补最小能力。

