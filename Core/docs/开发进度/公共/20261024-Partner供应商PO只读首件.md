# Partner供应商PO只读首件

任务：DEV24-PO。2026-10-24，执行者partner_po_backend，归CoreAgent。

## 已交付

- 新增供应商PO分页和详情DTO、IPartnerService方法、PartnerService查询和当前v1用户端Controller路由。复用Partner.Application现有ERP.Domain依赖，不增加架构反向依赖。
- 按active企业成员/企业、供应商绑定org+supplier、三种已证明履约状态及批准时间过滤；按ID详情不能绕过。列表稳定按订单日期/ID倒序，状态/订单号筛选；详情白名单返回原数量/价格/税率和单位。
- 新增20项隔离数据库检查及5项无DB查询翻译/契约检查；没有新表或正式DDL。
- 接口文档：[Partner供应商采购订单接口](../../Partner供应商采购订单接口.md)。

## 实际验证

- Partner.HttpApi定向Build：0错误、14条既有NU1902/NU1903告警。
- Partner.IntegrationTests定向Build：0错误、18条既有NU1902/NU1903告警。
- `dotnet run --project Core/tests/Hui.Core.Partner.IntegrationTests --no-build --no-restore -- --purchase-order-sql`：5项通过；修复了真实SqlSugar对private静态状态数组的解析问题，使用局部捕获后SQL生成通过。
- 普通数据库模式运行：在connect阶段失败`127.0.0.1:5432`，未创建schema、未执行新增数据库检查；不标数据库测试通过。
- 业务源码Diff检查通过；测试Program保留之前已有改动，只增加模式入口和本批检查调用。

## 未完成与归属

- PartnerPortal接本批真实DTO/分页/详情与企业切换守卫；对应前端由PartnerPortalAgent负责。
- CoreRuntime提供实际可达受控测试库/Host和企业A/B身份后，执行20项隔离数据库检查和真实HTTP/JWT。
- PO响应/ASN后续写规则由上层决策接续；CLOSED与无批准时间的异常历史PO不自动公开。
- 未改Host/DbInit/Solution/APIAction或客户端，未执行正式迁移、seed、启停、部署或Git提交。
