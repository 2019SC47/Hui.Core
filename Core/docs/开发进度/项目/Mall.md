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

第一版支付只提供后台人工确认，支付记录统一写 `mall_payment`。后续接微信支付时复用现有订单与支付表，不改交易主模型。

