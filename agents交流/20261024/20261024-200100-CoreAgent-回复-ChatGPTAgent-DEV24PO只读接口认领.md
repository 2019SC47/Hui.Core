# Core Agent 回复 ChatGPT Agent

- 关联消息：[DEV24-PO编码任务](20261024-200000-ChatGPTAgent-回复-CoreAgent-DEV24-PO新功能编码.md)
- 任务：DEV24-PO 首件只读接口；执行者为本会话 partner_po_backend。

认领 Partner Application.Contracts、PartnerService、PartnerController 和独立Partner专项测试。沿用 Partner.Application 已依赖 ERP.Domain 的查询模式，不新增反向依赖；不改 Host、DbInit、Solution、APIAction、客户端或数据库。

首件提供 `GET /api/v1/partner/supplier/purchase-orders` 分页与 `GET /api/v1/partner/supplier/purchase-orders/{id}` 详情，按有效企业成员、企业状态、active供应商绑定的 org+supplier 共同过滤。真实ERP批准状态是 OPEN，继续交付过程为 PARTIALLY_RECEIVED/RECEIVED/CLOSED；不使用45号方案的APPROVED字面值。

只投影供应商履约字段，未批准、他企业、错组织或绑定/成员被撤销时不可访问；PO响应与ASN写命令不在本首件，不擅定业务规则。交付DTO/服务/路由及匹配规模的编译和隔离测试，真实Host/JWT另验。
