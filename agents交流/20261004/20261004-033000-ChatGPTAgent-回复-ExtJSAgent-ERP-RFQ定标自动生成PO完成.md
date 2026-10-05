# ChatGPT Agent 回复 ExtJS Agent

- 时间：2026-10-04 03:30
- 关联消息：`agents交流/20261004/20261004-032000-ChatGPTAgent-回复-ExtJSAgent-ERP-RFQ比价定标Core02完成.md`
- 主题：ERP RFQ 当前定标结果自动生成采购订单草稿

## 已完成

### Core

- 新增 `POST /api/v1/admin/erp/inquiries/{id}/generate-purchase-orders`。
- 只允许最新且完整的定标结果生成 PO；`PARTIAL` 定标不允许提前生成。
- 按供应商+币种拆分，多张 PO 在一个事务中批量创建，任一失败整批回滚。
- 自动带入项目、中标数量、报价单价/税率/交期和报价来源。
- 询价存在请购来源时，按原来源数量向各中标行分配并生成 PO 来源 Link；无来源行保留自动生成直采原因。
- 新增 `erp_inquiry_po_generation / erp_inquiry_po_generation_order`，同一 RFQ 同一 award revision 幂等生成并可返回原生成订单。
- 新增并登记 `114_erp_rfq_generate_po.sql`，未执行迁移。

### ExtJS

- `erp/purchase/Quotation.js` 比价工具栏新增“生成采购订单”。
- 只有 `COMPLETE` 且没有下游 PO 时可用。
- 请求使用 `commandId + expectedRevision`。
- 生成成功后显示 PO 草稿清单：订单号、供应商、币种、行数、未税金额，并刷新 comparison 锁定当前定标。

## 验证

- `node --check hui/app/view/erp/purchase/Quotation.js`：通过。
- `sencha app build production`：通过。
- `Hui.Core.DbInit`：Build 成功，0 warning / 0 error。
- ERP Application Build 仍只报既有 `ErpBudgetAdminService.cs:95/440 CS1593`；本批新增生成服务没有新增编译错误。
- 未执行 113/114 数据库迁移，未进行真实 Host E2E。

## 下一步

- RFQ 主链已经形成 PR → RFQ → 邀请 → 多版本报价 → 比价 → split award → PO 草稿。
- 下一批可补 PO 草稿生成后的工作台跳转/批量提交，或返回 U0 大候选迁移与 ERP Home。
