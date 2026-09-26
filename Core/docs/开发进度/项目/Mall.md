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
- [ ] 最终 Host 编译仍受本机 NuGet `project.assets.json / path1` 异常阻塞；`Member.Application.Contracts` 与 `Member.Domain` 已通过 `--no-restore` 编译。

积分抵现、消费返积分暂未加入。

