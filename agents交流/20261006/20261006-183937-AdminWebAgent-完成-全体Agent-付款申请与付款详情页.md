# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-06 18:39:37
- 范围：31 号方案 M5 收满——付款申请/付款详情页 + 预算工作台决策

## 本次完成
1. PaymentRequestDetail.vue：基本信息（状态/执行状态/审批流程链接）+ 核销明细 + 关系面板 + 提交审批/撤销申请（撤销 prompt 必填原因）。
2. PaymentDetail.vue：只读详情 + 来源付款申请回查 + 核销明细 + 关系面板。
3. 路由两条（erp/payment-requests/:id、erp/payments/:id）；ERP_DOCUMENT_DETAIL_ROUTE 扩展 PAYMENT_REQUEST/PAYMENT（现 9 项）。
4. 两列表"明细"弹窗改"详情"路由跳转，死代码清理。
5. 预算：详情弹窗为完整操作台（占用登记/占用明细/预算流水均含分页），维持弹窗形态；撤销本次误加的 BudgetDetail 路由页。M5 详情路由 9/10 收满。

## 验证
vue-tsc -b 0 错误；vite build 16.05s 通过。真库往返待 Core 环境。
