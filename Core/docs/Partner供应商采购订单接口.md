# Partner 供应商采购订单只读接口

2026-10-24，DEV24-PO 首件。当前源码提供分页和详情；响应/ASN写操作不在本首件。

## 路由与输入

- `GET /api/v1/partner/supplier/purchase-orders`：`pageIndex=1`、`pageSize=20`（沿PageRequest上限1000）、`keyword?`（订单号，最长100）、`status?`（只允许下述三种履约状态）。返回统一响应中的`PageResult<PartnerPurchaseOrderListDto>`。
- `GET /api/v1/partner/supplier/purchase-orders/{id}`：返回`PartnerPurchaseOrderDetailDto`。

两端点均需登录及`X-Partner-Company-Id`企业上下文。Controller只从当前登录人取得userId，不能由请求覆盖身份。

## 可见性

请求人必须是该企业的active成员，企业必须active，且存在active供应商绑定。每次列表和按ID详情查询都再次在数据库条件中约束绑定的companyId、orgId及supplierId，不能仅按供应商ID集合过滤组织。

订单仅公开当前ERP实际履约状态`OPEN / PARTIALLY_RECEIVED / RECEIVED`，并要求`ApprovedAt`非空。批准回调实际写`OPEN`和批准时间；方案中的`APPROVED`不是当前运行状态。不公开草稿、审批中、拒绝、取消、终止；`CLOSED`的PO关闭规则尚未核实，本首件也不公开。异常历史记录若生效状态但无批准时间，不自动补写或公开，由Core单独核查。

没有绑定、成员停用或企业停用时拒绝访问。不存在、其他企业或不可见状态的详情统一返回业务错误，避免泄漏订单存在性。状态筛选不能绕过可见性白名单。

## 返回白名单

列表：`id / orderNo / supplierName / status / revision / currencyId / currencyCode / orderDate / expectedDate / approvedAt`。

详情增加`items`；行字段：`id / lineNo / materialId / materialName / specification / uomId / uomName / orderedQty / receivedQty / unitPrice / taxRate / expectedDate`。

不返回内部orgId、projectId、创建/审批操作者、直采理由、来源请购/报价关系、预算或付款预占、库存数量。supplierName和materialName沿订单快照；单位/币种由现有主档解析。单价/税率/数量使用原decimal精度。

## 验证边界

本批Partner HttpApi与专项测试工程定向Build通过；五项无数据库的真实SqlSugar查询翻译/契约检查通过。数据库测试新增20项，覆盖A/B、组织错配、状态/批准事实、分页、撤销绑定/成员/企业权限，但运行在本机5432连接阶段失败，尚未执行。这些不是Host/JWT、页面或跨企业真实联调验收。

不新增表、迁移或权限码。Host已有Partner装配；客户端接实际路由，后续响应/ASN按确认的业务规则另批实现。
