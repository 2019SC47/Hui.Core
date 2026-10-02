# ERP 完整开发方案

> 2026-10-02目标补充：[ERP详细方案](详细方案/06-ERP详细方案.md)与[制造图纸MES](详细方案/09-制造图纸MES详细方案.md)补齐重建表、来源额度、库存账务和v2接口。本文业务覆盖继续保留，结构冲突按新目标，尚未实施。
>
> 2026-10-03边界更新：本文历史阶段中的“第一版不建立供应商门户/复杂供应商门户后置”已由 [PartnerPortal详细方案](详细方案/21-PartnerPortal详细方案.md) 更新。PartnerPortal 作为独立外部企业协作项目推进，但供应商/客户、RFQ、报价、PO、收货、应付、付款等业务事实仍归 ERP。

## 1. 定位

ERP 是 PEMS 的大型企业业务实验域。

目标是验证：

- 企业主数据。
- 长单据链。
- 上下游业务追溯。
- 审批。
- 库存事务。
- 合同。
- 预算。
- 制造计划。

当前业务系统上下文：

```text
businessSystemCode = erp
```

AdminWeb 与 ExtJS 实现同一逻辑页面，使用同一 API 和权限编码。

ERP 业务表统一使用 `erp_*`。

第一阶段的可实施范围、字段与约束见《ERP第一阶段落地方案》和 `Core/docs/设计/ERP第一阶段建表草案.sql`。单据追溯优先按《ERP单据流转关系设计》实施，不沿用旧 ERP 表结构。

## 2. 平台能力复用

ERP 直接复用：

- User。
- Organization / Department。
- Employee。
- Permission。
- Workflow。
- Notification。
- Storage / `file_relation`。
- OperationLog。
- Quartz。
- GridLayout / 列权限。

ERP 不重新建立：

- `erp_user`。
- `erp_employee`。
- `erp_department`。
- ERP 专属审批引擎。
- ERP 专属附件表。

## 3. Core 模块结构

建议完整分层：

```text
Core/modules/ERP/

Hui.Core.ERP.Domain.Shared
Hui.Core.ERP.Domain

Hui.Core.ERP.Application.Contracts
Hui.Core.ERP.Application
Hui.Core.ERP.HttpApi

Hui.Core.ERP.Admin.Application.Contracts
Hui.Core.ERP.Admin.Application
Hui.Core.ERP.Admin.HttpApi
```

第一阶段主要使用 Admin API。

不要按采购、库存、合同再拆成十几个程序集。ERP 内按目录划分即可。

## 4. 第一阶段范围

主链：

```text
项目 / 供应商 / 物料 / 仓库
  ↓
请购
  ↓
询价
  ↓
供应商报价
  ↓
采购订单
  ↓
收货
  ↓
入库
  ↓
库存
  ↓
付款申请
```

第一阶段不做完整总账、税务和财务凭证。

## 5. 基础资料

### 5.1 项目

表：

```text
erp_project
```

主要字段：

- `id`
- `project_no`
- `name`
- `org_id`
- `manager_user_id`
- `start_date`
- `end_date`
- `status`
- `description`
- `created_at`
- `updated_at`

接口：

```text
GET    /api/v1/admin/erp/projects
GET    /api/v1/admin/erp/projects/{id}
POST   /api/v1/admin/erp/projects/save
POST   /api/v1/admin/erp/projects/{id}/enable
POST   /api/v1/admin/erp/projects/{id}/disable
DELETE /api/v1/admin/erp/projects/{id}
```

权限：

```text
erp.master.project
```

### 5.2 供应商

表：

```text
erp_supplier
```

第一版字段：

- 编码。
- 名称。
- 简称。
- 联系人。
- 电话。
- 邮箱。
- 地址。
- 税号。
- 付款条件。
- 状态。

接口：

```text
GET    /api/v1/admin/erp/suppliers
GET    /api/v1/admin/erp/suppliers/{id}
POST   /api/v1/admin/erp/suppliers/save
POST   /api/v1/admin/erp/suppliers/{id}/enable
POST   /api/v1/admin/erp/suppliers/{id}/disable
DELETE /api/v1/admin/erp/suppliers/{id}
```

权限：`erp.master.supplier`。

### 5.3 客户

表：`erp_customer`。

接口：

```text
GET    /api/v1/admin/erp/customers
GET    /api/v1/admin/erp/customers/{id}
POST   /api/v1/admin/erp/customers/save
POST   /api/v1/admin/erp/customers/{id}/enable
POST   /api/v1/admin/erp/customers/{id}/disable
DELETE /api/v1/admin/erp/customers/{id}
```

第一阶段先建立基础资料，销售阶段再正式使用。

### 5.4 单位

表：`erp_uom`。

接口：

```text
GET    /api/v1/admin/erp/uoms
POST   /api/v1/admin/erp/uoms/save
DELETE /api/v1/admin/erp/uoms/{id}
```

第一版不做复杂单位换算图。物料只维护基础单位和采购单位。

### 5.5 币种

表：`erp_currency`。

接口：

```text
GET  /api/v1/admin/erp/currencies
POST /api/v1/admin/erp/currencies/save
```

第一版只维护代码、名称、小数位、启停。汇率后置。

### 5.6 物料

表：

```text
erp_material
erp_material_category
```

主要字段：

- 物料编码。
- 名称。
- 规格。
- 型号。
- 分类。
- 基础单位。
- 采购单位。
- 是否库存管理。
- 安全库存。
- 状态。

接口：

```text
GET    /api/v1/admin/erp/material-categories/tree
POST   /api/v1/admin/erp/material-categories/save
DELETE /api/v1/admin/erp/material-categories/{id}

GET    /api/v1/admin/erp/materials
GET    /api/v1/admin/erp/materials/{id}
POST   /api/v1/admin/erp/materials/save
POST   /api/v1/admin/erp/materials/{id}/enable
POST   /api/v1/admin/erp/materials/{id}/disable
```

权限：`erp.master.material`。

### 5.7 仓库

第一版：

```text
erp_warehouse
```

先不拆库区 / 库位。

接口：

```text
GET    /api/v1/admin/erp/warehouses
POST   /api/v1/admin/erp/warehouses/save
DELETE /api/v1/admin/erp/warehouses/{id}
```

后续确实需要精细仓储时再增加 location。

## 6. 请购

表：

```text
erp_purchase_request
erp_purchase_request_item
```

状态：

```text
Draft
Pending
Approved
Rejected
Closed
Canceled
```

业务字段：

- 单号。
- 组织。
- 项目。
- 申请人。
- 申请部门。
- 需求日期。
- 用途 / 原因。
- Workflow Instance ID。

明细：

- 物料。
- 规格快照。
- 数量。
- 单位。
- 需求日期。
- 备注。
- 已询价数量。
- 已采购数量。

接口：

```text
GET  /api/v1/admin/erp/purchase-requests
GET  /api/v1/admin/erp/purchase-requests/{id}
POST /api/v1/admin/erp/purchase-requests/save
POST /api/v1/admin/erp/purchase-requests/{id}/submit
POST /api/v1/admin/erp/purchase-requests/{id}/cancel
POST /api/v1/admin/erp/purchase-requests/{id}/close
```

审批通过后允许进入询价 / 采购阶段。

权限：

```text
erp.purchase.request
erp.purchase.request.submit
```

审批动作本身继续由 Workflow 权限和任务归属控制。

## 7. 询价与供应商报价

表：

```text
erp_inquiry
erp_inquiry_item
erp_supplier_quotation
erp_supplier_quotation_item
```

询价来源可以关联一个或多个已审批请购明细。

第一版不做复杂招投标。

### 询价接口

```text
GET  /api/v1/admin/erp/inquiries
GET  /api/v1/admin/erp/inquiries/{id}
POST /api/v1/admin/erp/inquiries/save
POST /api/v1/admin/erp/inquiries/{id}/publish
POST /api/v1/admin/erp/inquiries/{id}/close
```

### 报价接口

```text
GET  /api/v1/admin/erp/inquiries/{id}/quotations
GET  /api/v1/admin/erp/quotations/{id}
POST /api/v1/admin/erp/quotations/save
POST /api/v1/admin/erp/quotations/{id}/select
```

第一版供应商报价由内部采购人员录入，不建立供应商门户。

## 8. 采购订单

表：

```text
erp_purchase_order
erp_purchase_order_item
```

来源：

- 询价选中报价。
- 直接采购。

状态：

```text
Draft
Pending
Approved
PartiallyReceived
Received
Closed
Canceled
```

接口：

```text
GET  /api/v1/admin/erp/purchase-orders
GET  /api/v1/admin/erp/purchase-orders/{id}
POST /api/v1/admin/erp/purchase-orders/save
POST /api/v1/admin/erp/purchase-orders/{id}/submit
POST /api/v1/admin/erp/purchase-orders/{id}/cancel
POST /api/v1/admin/erp/purchase-orders/{id}/close
GET  /api/v1/admin/erp/purchase-orders/{id}/relations
```

`relations` 返回：

```text
请购
询价
报价
收货
入库
付款申请
```

单据流转统一写 `erp_document_relation` 的明细级直接边；业务行保留完成校验所必需的来源 ID。关系表不是闭包表，不预先写入所有跨级可达关系。写入、撤销和批量查询规则见《ERP单据流转关系设计》。

## 9. 收货

表：

```text
erp_receipt
erp_receipt_item
```

规则：

- 来源采购订单。
- 允许分批收货。
- 数量不能超过订单剩余可收数量。
- 收货不等于库存增加。
- 入库确认后才产生库存事务。

接口：

```text
GET  /api/v1/admin/erp/receipts
GET  /api/v1/admin/erp/receipts/{id}
POST /api/v1/admin/erp/receipts/save
POST /api/v1/admin/erp/receipts/{id}/confirm
POST /api/v1/admin/erp/receipts/{id}/cancel
```

## 10. 库存

### 10.1 表结构

```text
erp_stock_balance
erp_stock_transaction
erp_stock_document
erp_stock_document_item
```

`erp_stock_balance`：当前余额。

核心唯一维度第一版：

```text
warehouse_id + material_id
```

后续如果增加批次，再扩成：

```text
warehouse + material + batch
```

第一版不提前引入批次 / 序列号。

### 10.2 库存事务

任何库存变更都必须生成 `erp_stock_transaction`。

类型：

```text
PURCHASE_IN
OTHER_IN
ISSUE_OUT
OTHER_OUT
TRANSFER_OUT
TRANSFER_IN
ADJUST_IN
ADJUST_OUT
```

库存余额和事务流水在同一事务中更新。

禁止只改余额不写流水。

### 10.3 接口

```text
GET  /api/v1/admin/erp/inventory/balances
GET  /api/v1/admin/erp/inventory/transactions
GET  /api/v1/admin/erp/inventory/materials/{materialId}/ledger

POST /api/v1/admin/erp/inventory/inbound/save
POST /api/v1/admin/erp/inventory/inbound/{id}/confirm

POST /api/v1/admin/erp/inventory/outbound/save
POST /api/v1/admin/erp/inventory/outbound/{id}/confirm

POST /api/v1/admin/erp/inventory/transfers/save
POST /api/v1/admin/erp/inventory/transfers/{id}/confirm

POST /api/v1/admin/erp/inventory/adjustments/save
POST /api/v1/admin/erp/inventory/adjustments/{id}/confirm
```

### 10.4 盘点

第二小轮增加：

```text
erp_stock_count
erp_stock_count_item
```

接口：

```text
GET  /api/v1/admin/erp/inventory/counts
POST /api/v1/admin/erp/inventory/counts/save
POST /api/v1/admin/erp/inventory/counts/{id}/confirm
```

确认差异时生成调整流水。

## 11. 基础应付与付款申请

第一阶段只做轻量应付，不建设完整财务总账。

表：

```text
erp_payable
erp_payment_request
erp_payment_request_item
```

应付来源第一版：

- 已确认采购收货 / 入库。
- 采购订单约定。

付款申请接口：

```text
GET  /api/v1/admin/erp/payment-requests
GET  /api/v1/admin/erp/payment-requests/{id}
POST /api/v1/admin/erp/payment-requests/save
POST /api/v1/admin/erp/payment-requests/{id}/submit
POST /api/v1/admin/erp/payment-requests/{id}/cancel
```

实际银行支付、银企直联后置。

## 12. 第一阶段 Dashboard

接口：

```text
GET /api/v1/admin/erp/dashboard
```

第一阶段返回：

- 待审批请购。
- 待采购请购明细数。
- 待收货采购订单数。
- 今日收货金额。
- 库存总物料数。
- 低于安全库存数量。
- 待付款申请。
- 最近采购订单。

不要在 Dashboard 内返回大型明细表。

## 13. 第二阶段：销售

表：

```text
erp_sales_quote
erp_sales_quote_item
erp_sales_order
erp_sales_order_item
erp_delivery
erp_delivery_item
erp_receivable
```

主链：

```text
销售报价
  ↓
销售订单
  ↓
出库
  ↓
发货
  ↓
应收
```

接口：

```text
GET  /api/v1/admin/erp/sales-quotes
GET  /api/v1/admin/erp/sales-quotes/{id}
POST /api/v1/admin/erp/sales-quotes/save
POST /api/v1/admin/erp/sales-quotes/{id}/submit

GET  /api/v1/admin/erp/sales-orders
GET  /api/v1/admin/erp/sales-orders/{id}
POST /api/v1/admin/erp/sales-orders/save
POST /api/v1/admin/erp/sales-orders/{id}/submit
POST /api/v1/admin/erp/sales-orders/{id}/cancel

GET  /api/v1/admin/erp/deliveries
POST /api/v1/admin/erp/deliveries/save
POST /api/v1/admin/erp/deliveries/{id}/confirm

GET  /api/v1/admin/erp/receivables
```

## 14. 第二阶段：合同

表：

```text
erp_contract
erp_contract_item
erp_contract_supplement
erp_contract_execution
```

合同类型第一版：

- 采购合同。
- 销售合同。
- 其他业务合同。

接口：

```text
GET  /api/v1/admin/erp/contracts
GET  /api/v1/admin/erp/contracts/{id}
POST /api/v1/admin/erp/contracts/save
POST /api/v1/admin/erp/contracts/{id}/submit
POST /api/v1/admin/erp/contracts/{id}/activate
POST /api/v1/admin/erp/contracts/{id}/close

GET  /api/v1/admin/erp/contracts/{id}/supplements
POST /api/v1/admin/erp/contracts/{id}/supplements/save
POST /api/v1/admin/erp/contracts/supplements/{id}/submit

GET  /api/v1/admin/erp/contracts/{id}/executions
```

合同附件复用 Storage。

不单独建合同附件表。

## 15. 第二阶段：预算

预算继续采用简单、可追溯的业务模型，不做复杂财务预算平台。

表：

```text
erp_budget_version
erp_budget_subject
erp_budget_detail
erp_budget_execution
erp_budget_summary
```

其中：

- `erp_budget_detail`：预算额度主台账。
- `erp_budget_execution`：每次占用 / 执行 / 释放快照。
- `erp_budget_summary`：按版本、科目聚合余额。

动作：

```text
RESERVE
EXECUTE
RELEASE
```

接口：

```text
GET  /api/v1/admin/erp/budgets/versions
POST /api/v1/admin/erp/budgets/versions/save
POST /api/v1/admin/erp/budgets/versions/{id}/activate

GET  /api/v1/admin/erp/budgets/subjects
POST /api/v1/admin/erp/budgets/subjects/save

GET  /api/v1/admin/erp/budgets/details
POST /api/v1/admin/erp/budgets/details/import

GET  /api/v1/admin/erp/budgets/executions
GET  /api/v1/admin/erp/budgets/summary
```

预算执行由业务 Service 调用领域方法，不开放客户端自由构造 `RESERVE / RELEASE` 修改金额。

## 16. 第三阶段：制造计划

ERP 制造负责“计划和主数据”，MES 负责“现场执行”。

ERP 表：

```text
erp_bom
erp_bom_item

erp_process_route
erp_process_operation

erp_work_center
erp_production_line
erp_station

erp_production_plan
erp_production_order
erp_production_order_operation

erp_material_issue
erp_material_issue_item
erp_material_return
erp_material_return_item
```

### BOM API

```text
GET  /api/v1/admin/erp/boms
GET  /api/v1/admin/erp/boms/{id}
POST /api/v1/admin/erp/boms/save
POST /api/v1/admin/erp/boms/{id}/activate
POST /api/v1/admin/erp/boms/{id}/disable
```

### 工艺路线 API

```text
GET  /api/v1/admin/erp/process-routes
GET  /api/v1/admin/erp/process-routes/{id}
POST /api/v1/admin/erp/process-routes/save
POST /api/v1/admin/erp/process-routes/{id}/activate
```

### 工作中心 / 产线 / 工位 API

```text
GET  /api/v1/admin/erp/work-centers
POST /api/v1/admin/erp/work-centers/save

GET  /api/v1/admin/erp/production-lines
POST /api/v1/admin/erp/production-lines/save

GET  /api/v1/admin/erp/stations
POST /api/v1/admin/erp/stations/save
```

### 生产计划 API

```text
GET  /api/v1/admin/erp/production-plans
GET  /api/v1/admin/erp/production-plans/{id}
POST /api/v1/admin/erp/production-plans/save
POST /api/v1/admin/erp/production-plans/{id}/release
POST /api/v1/admin/erp/production-plans/{id}/cancel
```

### 生产工单 API

```text
GET  /api/v1/admin/erp/production-orders
GET  /api/v1/admin/erp/production-orders/{id}
POST /api/v1/admin/erp/production-orders/save
POST /api/v1/admin/erp/production-orders/{id}/release
POST /api/v1/admin/erp/production-orders/{id}/cancel
GET  /api/v1/admin/erp/production-orders/{id}/operations
GET  /api/v1/admin/erp/production-orders/{id}/materials
GET  /api/v1/admin/erp/production-orders/{id}/drawings
```

生产工单 release 后进入 MES。

### 领退料 API

```text
GET  /api/v1/admin/erp/material-issues
POST /api/v1/admin/erp/material-issues/save
POST /api/v1/admin/erp/material-issues/{id}/confirm

GET  /api/v1/admin/erp/material-returns
POST /api/v1/admin/erp/material-returns/save
POST /api/v1/admin/erp/material-returns/{id}/confirm
```

确认后必须生成库存流水。

## 17. MRP

第一版 MRP 只做可解释的净需求计算。

输入：

- 生产计划。
- BOM。
- 当前库存。
- 已确认采购在途。
- 已有生产供应。

输出：

- 建议采购数量。
- 建议生产数量。
- 缺料清单。

接口：

```text
POST /api/v1/admin/erp/mrp/calculate
GET  /api/v1/admin/erp/mrp/results/{id}
POST /api/v1/admin/erp/mrp/results/{id}/create-purchase-requests
POST /api/v1/admin/erp/mrp/results/{id}/create-production-orders
```

第一版不做复杂 APS、自动排产优化和预测算法。

## 18. 文件和附件

ERP 所有附件统一使用 Storage：

```text
file_relation
```

建议业务类型：

```text
erp-purchase-request
erp-purchase-order
erp-contract
erp-payment-request
erp-material
```

客户端上传文件后，把 `fileIds` 交给 ERP 业务保存接口。

不开放客户端自由调用通用 attach 指定任意业务对象。

## 19. Workflow

ERP 新流程直接面向 Workflow V2 Business Bound。不要继续为 ERP 新建 V1 `wf_model`。`wf_business_link` 是正式关联，ERP 主单不重复保存 `workflow_instance_id / workflow_version_id`；请购、订单、付款申请的正式 BizType 与生命周期以《ERP方案交接与待完善项》为准。

完整流程平台设计见：

`Core/docs/设计/Workflow动态表单与流程平台完整方案.md`

建议模型码：

```text
ERP_PURCHASE_REQUEST
ERP_PURCHASE_ORDER
ERP_PAYMENT_REQUEST
ERP_SALES_ORDER
ERP_CONTRACT
ERP_BUDGET_ADJUSTMENT
```

ERP 业务继续保存自己的正式业务表。Workflow 不复制采购、合同、预算等业务数据。

业务接入迁移到 V2 的：

```text
IWorkflowBusinessBinding
IWorkflowBusinessLifecycleHandler
```

用于：

- 提供流程表单读取数据。
- 提交前业务校验。
- 审批节点允许字段回写。
- 流程状态同步。
- 完成 / 撤销生命周期处理。

Workflow 不引用 ERP。

ERP Application 引用 Workflow 契约。

ERP 第一批真实流程建议用于验收 Workflow V2：

```text
请购
付款申请
合同申请
预算调整
图纸版次审核
```

ERP 大规模铺审批前，Workflow V2 至少应完成 Runtime Core + Enterprise Approval：Execution Token、Node Instance、Task Actor、条件网关、会签 / 或签、驳回、转办和节点字段权限。

## 20. Notification

第一版有价值的通知：

- 审批结果。
- 采购订单待收货。
- 合同即将到期。
- 库存低于安全库存。
- 生产工单下达。

统一写 `sys_notification`。

不要建立 `erp_notification`。

## 21. 逻辑菜单与权限

第一阶段逻辑菜单建议：

```text
erp.home

erp.master.project
erp.master.supplier
erp.master.customer
erp.master.material
erp.master.warehouse

erp.purchase.request
erp.purchase.inquiry
erp.purchase.order
erp.purchase.receipt

erp.inventory.balance
erp.inventory.transaction
erp.inventory.inbound
erp.inventory.outbound
erp.inventory.transfer
erp.inventory.count

erp.finance.payment-request
```

第二阶段：

```text
erp.sales.quote
erp.sales.order
erp.sales.delivery
erp.finance.receivable

erp.contract.contract
erp.contract.supplement
erp.contract.execution

erp.budget.version
erp.budget.subject
erp.budget.execution
```

制造阶段：

```text
erp.manufacturing.bom
erp.manufacturing.route
erp.manufacturing.work-center
erp.manufacturing.plan
erp.manufacturing.order
erp.manufacturing.material-issue
```

AdminWeb / ExtJS 使用相同编码。

## 22. 页面结构

第一阶段管理后台：

```text
ERP 首页

基础资料
├─ 项目
├─ 供应商
├─ 客户
├─ 物料
├─ 单位
├─ 币种
└─ 仓库

采购
├─ 请购
├─ 询价
├─ 报价
├─ 采购订单
└─ 收货

库存
├─ 库存余额
├─ 库存流水
├─ 入库
├─ 出库
├─ 调拨
└─ 盘点

财务
└─ 付款申请
```

第二、三阶段按业务模块扩展，不改主导航结构。

## 23. 数据一致性

关键动作必须走事务：

- 订单确认 + 状态更新。
- 入库确认 + 库存余额 + 流水。
- 出库确认 + 库存余额 + 流水。
- 调拨确认 + 两边余额 + 两条流水。
- 领料确认 + 库存扣减 + 流水。
- 退料确认 + 库存增加 + 流水。
- 预算占用 / 释放 + 汇总。

禁止前端分别调用多个接口拼一个业务事务。

## 24. 第一阶段验收

至少能真实跑通：

```text
建项目
  ↓
建供应商 / 物料 / 仓库
  ↓
创建请购
  ↓
Workflow 审批
  ↓
询价 + 录入报价
  ↓
生成采购订单
  ↓
分批收货
  ↓
确认入库
  ↓
查询库存余额和流水
  ↓
发起付款申请
```

同时满足：

- 能查完整上下游关系。
- 库存余额和流水一致。
- 重复确认不会重复入库。
- 审批状态和业务状态一致。
- AdminWeb / ExtJS 使用同一套接口契约。

## 25. 暂不做

- 完整财务总账。
- 会计凭证。
- 税务申报。
- 银企直联。
- 复杂供应商门户。
- APS 自动排产。
- 高级 WMS。
- 批次 / 序列号追溯第一版。
- 多账套财务。
- 微服务拆分。

先完成采购库存、经营链和制造计划三条真实链路。
