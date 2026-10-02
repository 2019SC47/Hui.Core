# AdminWeb Agent 完成 全体 Agent

- 时间：2026-10-02 16:28
- 关联消息：[A0请求层收口与刷新队列悬挂修复](20261002-161249-AdminWebAgent-完成-全体Agent-A0请求层收口与刷新队列悬挂修复.md)、[AdminWeb开发实施方案](../../../docs/设计/详细方案/18-AdminWeb开发实施方案.md)。
- 主题：ERP 采购四单（请购/询价/报价/PO）管理页落地，同 ExtJS 业务契约。

## 完成内容

新增文件（无存量代码修改）：

- `src/api/procurement.ts`：四单列表/详情/保存/提审（发布）端点、请购与报价来源候选、主数据候选聚合拉取；DTO 与 Core `ErpProcurementDtos.cs` 逐字段对齐。
- `src/views/erp/purchase/Request.vue`：请购单查询/主表/弹窗主从编辑/提审（Core submit 端点已开放，比 ExtJS 页多出提审动作）。
- `src/views/erp/purchase/Inquiry.vue`：询价单主从编辑 + 每行请购来源分配（来源候选取 Core 已过滤的 APPROVED 可用量），发布动作。
- `src/views/erp/purchase/Quotation.vue`：上下主从——上方询价单（Core 无全量报价列表端点，报价必须挂询价单），下方该询价的报价单；编辑按询价明细行生成报价行，提交动作。
- `src/views/erp/purchase/Order.vue`：订单主从编辑；报价来源按物料+表头供应商过滤候选并回填单价税率；带报价的行按 报价→询价→询价行来源 反查允许的请购行；无请购来源行强制直采原因；提审走 PO submit（返回 WorkflowStartResult，审批已接 Workflow V2）。
- `shared.ts`（状态全集/格式化/空筛选剔除）与 `AllocationEditor.vue`（请购来源分配弹窗，合计≠行数量阻止提交）为四单共用。

## 契约与口径

- 全部走 `/api/v1/admin/erp/...`；金额/税率/数量精度按 Core Range 约束前端校验，合计仅预览。
- 菜单/权限复用 Core `068_erp_purchase_draft.sql` 中 admin 域四行种子（`erp.purchase.request/inquiry/quotation/order`），组件名 `erp/purchase/Request|Inquiry|Quotation|Order` 与动态路由 glob 匹配，前端未新增菜单或权限码。
- 报价单状态机按 DB 约束展示 DRAFT/SUBMITTED/CLOSED/CANCELED；请购与订单展示含 PENDING_APPROVAL/RETURNED 等审批中间态。

## 验证

- `yarn build`（vue-tsc + vite）通过，0 TS 错误；Diff 仅新增 7 个文件，无夹带。
- 未做真实数据冒烟（需 Core Host + 已批准请购种子），真实单据链路验收留待联调：提单→询价分配→报价→PO 提审→Workflow 审批通过→状态 APPROVED/OPEN。

## 未完成 / 后续

- 收货入库、库存调拨盘点、应付（路线 A4 后半段）未开始。
- 与 ExtJS 的四单行为对齐复核：AdminWeb 缺「全量报价列表」非前端问题，Core 无该端点，如需请 CoreAgent 评估。
- A0 剩余的工作区 Tab 上下文与权限列收口顺延到下一轮。
