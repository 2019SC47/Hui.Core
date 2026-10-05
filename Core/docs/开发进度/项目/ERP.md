# ERP 项目开发方案与推进进度

## 2026-10-04 请购采购员角色待办

- 已审批请购中只要仍存在 `OrderedQty < Quantity` 的明细，就投影为统一待办 `erp-purchase-request-sourcing`。
- 待办按当前组织分配给固定业务角色 `PURCHASER`，使用 `claimable` 公共采购池，并要求来源权限 `erp.purchase.request`；不把采购员提前展开为多条用户待办。
- 采购员先领取请购再处理。领取后其他采购员不再看到该条；领取人可释放回公共池。领取状态只属于 WorkItem 工作分派，不改变 ERP 请购、询价或采购订单业务状态。
- 最早未完成需求日期作为截止时间；逾期标 urgent，3 天内到期标 high。
- 采购订单审批生效后的来源数量回写会同步重算受影响请购。全部采购完成时关闭待办，部分采购继续保留。
- Reconcile Provider 可从 `APPROVED + 剩余数量` 事实重建该投影，用于修复异常漏写；正常链路仍由 Workflow/PO 同事务同步。
- `116_work_item_reconcile_and_purchaser.sql` 只登记 `PURCHASER` 固定角色，不擅自绑定现有系统角色。实际角色通过系统角色维护显式选择固定角色并授予 ERP 采购权限。
- `117_work_item_claim.sql` 增加 WorkItem 级领取状态与查询索引；未执行正式库升级。

## 2026-10-04 RFQ 生成 PO 后批量送审

- Comparison 现在返回当前定标版本自动生成的采购订单清单，包含订单号、供应商、币种、状态、Revision、行数和金额。
- 新增 `POST /api/v1/admin/erp/inquiries/{id}/generated-purchase-orders/submit`，用于提交当前定标版本生成的 PO。
- 批量提交只自动处理“生成后未修改”的 `DRAFT + Revision=0` 订单；已提交、已生效、已退回或后续人工修改的订单直接跳过，避免工作台覆盖采购员后续处理。
- 每张 PO 使用由批次 `commandId + orderId` 派生的稳定 Workflow CommandId。单张业务失败记录失败原因并继续下一张；已经成功启动的流程不伪装成整批事务回滚。
- `ErpPurchaseOrderWorkflowBinding.ValidateBeforeStartAsync` 补充状态和空明细校验，批量入口与单张入口共享最终 Workflow 业务边界。
- 批量返回逐单 `SUBMITTED / SKIPPED / FAILED`、流程实例号和说明，前端可明确展示部分成功结果。
- 验证：ExtJS `node --check` 与 production build 通过；ERP Application Build 仍仅被既有 `ErpBudgetAdminService.cs:95/440 CS1593` 阻断，本批文件无新增编译错误。

## 2026-10-04 RFQ 定标结果自动生成 PO 草稿

- 新增 `POST /api/v1/admin/erp/inquiries/{id}/generate-purchase-orders`，输入 `commandId + expectedRevision`，只允许当前 RFQ 最新定标版本生成采购订单。
- 只有 `awardStatus=COMPLETE` 才允许生成。部分定标不能提前生成，避免 PO 创建后定标锁定导致剩余行无法继续定标。
- 生成按 `supplierId + currencyId` 分组，一次事务批量创建多张 `DRAFT` 采购订单、订单行和请购来源 Link；不循环调用 `SaveAsync`，任一环节失败整批回滚。
- 自动继承 RFQ 项目、中标报价数量/价格/税率/交期；询价行存在请购来源时按原来源数量顺序分配到各中标 PO 行，保证后续 PO 审批仍能沿用既有请购/报价写回守恒。
- 无请购来源的询价行生成直采订单行，并在对应 PO 头记录由该 RFQ 定标自动生成的直采原因。
- 新增 `erp_inquiry_po_generation / erp_inquiry_po_generation_order` 保存生成幂等事实与生成订单集合；同一 `inquiry + awardRevision` 不重复创建，重放返回已有订单。
- 新增迁移 `114_erp_rfq_generate_po.sql` 并登记 DbInit；未执行迁移。
- 验证：DbInit Build 0 warning / 0 error。ERP Application Build 仍仅被既有 `ErpBudgetAdminService.cs:95/440 CS1593` 阻断，本批新增服务没有新增编译错误。



## 2026-10-04 RFQ Core-02 Comparison / Award

- 新增 `113_erp_rfq_award.sql`：`erp_inquiry_award` 保存每次定标版本的行级事实；`erp_inquiry_award_command` 保存幂等命令、来源 Revision、结果 Revision 与 payload hash。
- 新增 `GET /api/v1/admin/erp/inquiries/{id}/comparison`，一次返回询价行、邀请供应商、当前有效 SUBMITTED 报价、当前定标结果、`awardStatus/awardStarted/awardLocked/allowedActions`。
- 新增 `POST /api/v1/admin/erp/inquiries/{id}/awards`，支持逐行定标与 split award；同一询价行中标合计不能超过询价数量，单报价行中标数量不能超过该报价数量。
- 定标按 `commandId + expectedRevision` 幂等与并发保护；同 command 不同 payload 拒绝，保存后推进 RFQ Revision。定标可重复调整并保留历史版本，当前结果以最新 award revision 为准。
- 一旦出现定标命令，RFQ 冻结新的报价保存/提交，避免定标后供应商再提交 V3 使当前结果失去依据。
- PO 保存增加定标约束：RFQ 已定标时只能引用当前中标报价行，且累计已批准数量 + 本单数量不能超过中标数量；直采和未进入定标的旧链保持原规则。
- PO 审批通过写回报价来源时再次按当前定标数量做条件更新，防止并发草稿绕过保存阶段校验。
- 已存在任何引用该 RFQ 报价行的下游 PO 时禁止重新定标，防止定标历史与订单来源相互冲突。
- `Hui.Core.DbInit` 已登记 113，Build 成功；未执行迁移。ERP Application Build 仍仅被既有 `ErpBudgetAdminService.cs:95/440 CS1593` 阻断，本批文件没有新增编译错误。


## 2026-10-04 RFQ ExtJS 消费第一批

- ExtJS 询价单已消费供应商邀请事实：草稿阶段维护邀请名单，发布前由 Core 校验至少一个有效邀请供应商；供应商选择使用分页 Options，不再全量拉取。
- ExtJS 报价页按询价邀请名单录入报价，列表展示报价版本，`SUPERSEDED` 历史版本可只读查看；保存/提交均携带 Revision。
- Core `ErpInquiryItemDto` 补 `materialCode/materialName`，用于询价/报价工作台显示真实物料。Application 按物料 ID 批量查询，不在循环中访问数据库。
- ExtJS production build 已通过。ERP Admin HttpApi 仍被既有 `ErpBudgetAdminService.cs:95/440 CS1593` 阻断，本批无新增编译错误。
- 下一步仍是 RFQ Comparison + 行级/拆分定标，完成后再接 PO 生成链。


> 业务系统上下文：`businessSystemCode = erp`
> 
> 数据库表前缀：`erp_*`
> 
> 关联设计方案：`docs/设计/详细方案/06-ERP详细方案.md`、`docs/设计/详细方案/09-制造图纸MES详细方案.md`、`docs/设计/详细方案/21-PartnerPortal详细方案.md`

---

## 1. 系统定位与核心原则

ERP 是 PEMS 平台内最核心的企业级长链业务实验域，重点验证：
1. **企业主数据治理**：组织、部门、员工（复用 Platform）、项目、供应商、客户、物料分类与主物料、计量单位、仓库、币种。
2. **长业务链单据流转网**：基于 `erp_document_relation` 实现跨单据上下游追踪、来源行选择、数量占用与冲销。
3. **Workflow V2 深度业务绑定（Business Bound）**：业务数据保存在 `erp_*` 业务表，Workflow 仅管理流程运行事实，通过 `IWorkflowBusinessContractProvider` 与 `IWorkflowBusinessLifecycleHandler` 驱动业务状态变化。
4. **多客户端统一服务**：AdminWeb 与 ExtJS 共享相同的菜单编码、页面权限码和 Core API，仅前端呈现形态不同。

---

## 2. 阶段演进路线

```text
E1 基础资料 ──► E2 采购供应链闭环 ──► E3 销售与仓储流转 ──► E4 合同与预算 ──► E5 制造计划与 MRP
(8实体)         (PR/RFQ/Quote/PO)     (出入库/调拨/销售)   (预算占用/付款)      (交接 MES)
```

### 第一阶段（E1 + E2）：基础资料与供应链采购闭环【当前阶段】
- **E1 基础资料**：
  - 项目台账（`erp_project`）
  - 供应商管理（`erp_supplier`）与客户管理（`erp_customer`）
  - 物料分类（`erp_material_category`）与物料台账（`erp_material`）
  - 计量单位（`erp_unit`）、仓库库房（`erp_warehouse`）、币种汇率（`erp_currency`）
- **E2 采购供应链**：
  - 请购单 PR（`erp_purchase_request` + `erp_purchase_request_item`）
  - 询价单 RFQ（`erp_inquiry` + `erp_inquiry_item`）
  - 供应商报价单 Quote（`erp_quotation` + `erp_quotation_item`），支持单品多明细报价与分别中标
  - 采购订单 PO（`erp_purchase_order` + `erp_purchase_order_item`）
  - 单据流转关系（`erp_document_relation`）：跟踪来源行（Source）与目标行（Target），记录状态（Planned 草稿占用 / Effective 正式生效），在采购订单提审时锁定请购数量，杜绝超购超支。
- **流程集成**：发布 `erp.purchase.request.approval` Workflow V2 流程，打通首条真实 Business Bound 审批流。

### 第二阶段（E3 + E4）：销售、仓储与财务管控
- 销售报价、销售订单、销售发货、客户对账；
- 采购收货、入库检验、生产领料出库、仓库移库调拨、盘点与库存流水（`erp_inventory_transaction`）；
- 年度预算科目编制、项目预算占用/执行/释放、应付账款、付款申请与发票登记。

### 第三阶段（E5）：生产计划与制造准备
- 产品 BOM 结构树（`erp_bom` + `erp_bom_item`）；
- 标准工艺路线（`erp_routing` + `erp_routing_operation`）；
- 工作中心、产线、工位建模；
- 主生产计划（MPS）与物料需求计划（MRP）运算；
- 生产工单下发（生成工单后移交 MES 执行）。

---

## 3. 当前已落地基线（截至 2026-10-01）

### 后端 Core
- [x] 完成 E1 基础资料 8 张业务表设计与 SqlSugar 实体映射；
- [x] 完成 E2A 采购 4 单（请购、询价、报价、采购订单）主从实体与 `erp_document_relation` 流转关系表；
- [x] 新增 `ErpProcurementWorkflowContractProvider` 并注册进 DI，向 Workflow V2 暴露请购单审批 Contract Snapshot（字段、变量、审批摘要）；
- [x] 完成真机首条 V2 Business 应用创建与发布：`erp.purchase.request.approval`（Version 2），配置默认路由并通过 Resolve Preview 命中；
- [x] `ErpDocumentListDto` 补齐可空 `SupplierId / SupplierName`，采购订单读快照列回填，报价列表 LeftJoin 供应商回填；
- [x] 修复 SqlSugar 条件更新（`WhereIF`）与 JSONB 写操作隐式类型转换 AOP 拦截器（`JsonbWriteCaster`）。
- [x] 数据库种子：`030_extjs_erp_menu_enable.sql`、`032_extjs_erp_menu_enable_second.sql`、`033_extjs_erp_purchase_menu_enable.sql` 已落库 `aster`。

### 前端 ExtJS
- [x] 完成 E1 基础资料 8 张正式管理页开发（项目、供应商、客户、物料、分类、单位、仓库、币种）；
- [x] 完成 E2 采购 4 张单据业务页开发（请购单、询价单、报价单、采购订单），支持主从表格联动、候选来源过滤反查；
- [x] 采购订单主表与报价从表增加「供应商」列呈现；
- [x] 对齐 Core 全局统一异常包络（`403 + code:1300001`）与权限目录方案 A。
- [x] 采购请购单提审端点 `POST /api/v1/admin/erp/purchase-requests/{id}/submit` 闭环落地：
  - 乐观锁 Revision 校验与状态守卫（限 `DRAFT / RETURNED` 提审）；
  - 自动绑定 Workflow V2 Business 审批流 `erp.purchase.request.approval`；
  - 提审成功自动推进状态为 `PENDING_APPROVAL`；
  - 审批通过（`tasks/{id}/approve`）自动流转为 `APPROVED`；
  - 审批驳回（`tasks/{id}/reject`）自动流转为 `REJECTED`；双通路真机实测全部通过。
- [x] 采购订单 PO 提审端点 `POST /api/v1/admin/erp/purchase-orders/{id}/submit` 与 Workflow V2 全链路闭环：
  - 播种 `035_erp_purchase_order_workflow_definition.sql`，发布 `erp.purchase.order.approval`（Version 1）；
  - 落地 `ErpPurchaseOrderWorkflowBinding` 实现 `IWorkflowBusinessBinding` 与 `IWorkflowBusinessLifecycleHandler`；
  - 提审成功状态推进至 `PENDING_APPROVAL`；
  - 待办审批通过（`approve`）驱动 PO 状态变更为 `OPEN`（满足 `ck_erp_purchase_order_status` 约束）；
  - 在审批通过同事务内激活 `erp_document_relation` 的 `EffectiveAt`，锁定上游请购单行已购数量；
  - 待办审批驳回（`reject`）驱动 PO 状态流转为 `REJECTED`；双通路真机实测通过，时间轴事件完整记录。

### 前端 AdminWeb
- [x] 动态路由与工作区已支持 `businessSystemCode = erp` 切换；
- [x] 角色管理页权限目录已支持 ERP 权限码树形勾选；
- [ ] 采购单据业务管理页面待开发。

---

## 当前补充：E3 销售与仓储流转

- [x] 完成采购收货 / 正式入库接口：收货确认只累计 PO 合格收货量，入库过账才增加 `erp_inventory`；两条命令均使用 `commandId + expectedRevision` 做幂等与乐观锁。
- [x] 完成库存余额 / 流水查询，`erp_inventory_flow` 统一返回 `flowType / sourceId / sourceItemId`；采购入库为 `PURCHASE_IN` 正数流水。
- [x] 完成销售订单实体与管理接口：`erp_sales_order`、`erp_sales_order_item`；
- [x] 完成销售发货实体与管理接口：`erp_delivery`、`erp_delivery_item`；
- [x] 完成销售订单 / 发货分页与详情接口；销售发货过账使用 `commandId + expectedRevision`，批量更新库存和订单行，不在循环内访问数据库；
- [x] 完成发货过账闭环：移动平均成本扣减 `erp_inventory`、写 `SALE_OUT` 负数流水、更新销售订单交付数量；
- [x] 销售订单状态自动流转：部分交付 `DELIVERING`，全部交付 `COMPLETED`。
- [x] `070_erp_goods_stock_receipt.sql` 已覆盖采购收货 / 入库 / 现存量，`073_erp_sales_delivery.sql` 已进入 DbInit 升级链；本轮按用户要求不执行编译与数据库迁移，不把脚本标记为已落库。
- [x] ERP 库存 API 权限收口为 `erp.stock.goods-receipt / receipt / inventory / flow`，确认收货与入库过账拆独立高风险动作权限；ExtJS 菜单 / 按钮种子已写入 `seed/036_extjs_erp_oa_school_permissions.sql`。
- [x] 完成仓间调拨第一版：草稿、查询、取消、过账；过账在同事务按移动平均成本扣源仓、增目标仓，写成对 `TRANSFER_OUT / TRANSFER_IN` 流水，`075_erp_stock_transfer.sql` 已进入升级链。
- [x] 补齐销售 / 调拨运行时权限：`PLATFORM_OPS` 获得 `erp.sales.order / delivery / delivery.post / erp.stock.transfer / transfer.post`，高风险过账动作进入 `sys_function_action`；增量种子为 `seed/039_erp_sales_transfer_permissions.sql`，客户端页面未落地前不提前创建空菜单。

## 4. 下一步待办清单

1. **ERP E3 收尾（P1）**：
   - 完善盘点等库存业务；盘盈成本口径在方案定稿前不擅自实现。
   - 销售菜单待对应客户端页面开发后再放开，不提前种缺少组件的入口。
2. **AdminWeb 采购页面补齐（P1）**：
   - 参照 ExtJS 采购 4 单契约，完成 Element Plus 风格的采购管理页与主从表单。
3. **真实起服联调（P1）**：
   - 本机起服 Core Host，由 ExtJS 和 AdminWeb 进行真实采购单据保存与来源行分配端到端冒烟。
4. **E4 财务管控（P2）**：
4. **E4 财务管控（P2）**：
   - 预算事实层第一版已落地；后续继续应付来源生成、采购发票，以及确认采购/付款等业务的预算自动占用与执行时点。
## 2026-10-02 合同版本与签署冻结

- [x] 新增 `erp_contract / erp_contract_version`，合同主档与版本分离，版本只追加。
- [x] 合同类型支持 `PURCHASE / SALES / PROJECT`；采购合同必须绑定供应商，销售合同必须绑定客户，项目 / 币种 / 相对方均做现有主数据校验。
- [x] 新增合同分页 / 详情 / 创建、版本历史 / 追加、签署接口；版本追加使用 `expectedRevision` 乐观锁并生成 SHA-256 checksum。
- [x] 签署命令使用 `versionId + commandId + expectedRevision`；签署指定版本后写 `signed_version_id`，主表金额同步为签署版金额，后续不能继续追加版本。
- [x] 页面权限 `erp.contract`，签署拆高风险动作 `erp.contract.sign`；`082_erp_contract.sql` 已加入 DbInit，前端页面未落地前不提前创建菜单。
- [x] 本批没有把合同直接写入应付 / 应收 / 预算；应付生成点仍等待“确认收货或对账”业务口径定稿后再推进。
- [x] 本轮不执行 Build / DbInit。

## 2026-10-02 轻量应付与付款申请

- [x] 新增 `erp_payable / erp_payment_request / erp_payment_request_item`；应付台账保存原额、调整、已付和付款申请预占四类事实。
- [x] 新增应付分页查询，返回未付余额与当前可申请余额；不在本批自动生成应付，避免提前写死“确认收货 / 对账”生成点。
- [x] 新增付款申请分页 / 详情 / 草稿保存；一张申请只允许同一供应商、同一币种，应付来源一次批量校验，申请金额不能超过当前可申请余额。
- [x] 付款申请接入 Workflow V2 `erp.payment.request`；提交时同事务进入 `PENDING_APPROVAL` 并预占应付余额，预占查询按应付 ID 固定顺序加事务行锁，审批通过保留预占，退回申请人 / 驳回 / 取消 / 终止释放预占。
- [x] 新增业务侧取消入口：草稿 / 退回 / 驳回直接取消；审批中复用 Workflow V2 Cancel，不另写第二套审批取消逻辑。
- [x] 页面权限 `erp.finance`；提交 / 取消拆 `erp.finance.payment-request.submit / cancel` 高风险动作。`085_erp_finance_payment_request.sql` 已加入 DbInit，权限种子为 `seed/045_erp_finance_permissions.sql`。
- [x] `seed/048_oa_seal_erp_payment_workflow_definition.sql` 已补 `erp.payment.request` 默认 Workflow V2 应用与全局路由；已存在业务路由时不覆盖。
- [x] 本轮不执行 Build / DbInit / seed。

## 2026-10-02 实际付款与付款分摊

- [x] 新增 `erp_payment / erp_payment_allocation`，记录实际付款事实和应付分摊；第一版只做线下 / 模拟付款，不接银企直联。
- [x] 新增付款分页、详情和 `POST /api/v1/admin/erp/payments`。请求携带 `commandId / channel / referenceNo / allocations`，付款金额必须等于分摊合计。
- [x] 关联已审批付款申请时第一版按整单一次执行：供应商、币种、总额和每条应付分摊必须与审批结果完全一致；付款后释放该申请预占并把 `execution_status` 改为 `PAID`。
- [x] 不关联付款申请时允许登记线下直付，但只能使用 `未付 - 付款申请预占` 的余额，不能挤占其他审批中的付款申请。
- [x] 应付按 ID 固定顺序加事务行锁；付款、分摊、`paid_amount / reserved_payment_amount / status` 与付款申请执行状态在同一事务更新。应付全额结清后进入 `CLOSED`。
- [x] `commandId`、`org + channel + referenceNo` 双重防重复；正式付款拆高风险权限 `erp.finance.payment.post`。迁移为 `086_erp_payment.sql`，权限种子为 `seed/046_erp_payment_permissions.sql`。
- [x] ExtJS 已开发的销售订单、销售发货、仓间调拨、库存余额、库存流水正式菜单写入 `seed/047_extjs_erp_sales_stock_menu.sql`，发货 / 调拨过账动作绑定到对应页面。
- [x] 应付自动生成点仍未写死，继续等待“确认收货或对账”口径；付款事实不反推或伪造应付来源。
- [x] 本轮未执行 Build / DbInit / seed。

## 2026-10-03 Dashboard 实时刷新与 Workflow 数量口径修正

- [x] ERP 写侧接入 `IDashboardChangeNotifier`，业务提交成功后只发送“Snapshot 已变化”通知；Dashboard 事实仍由 `/api/v2/erp/dashboard/**` 重新读取，不把业务数据塞进 SignalR。
- [x] 通知挂在 `IUnitOfWork.OnCommitted` 的事务型写入口，推送失败不反向影响 ERP 提交；无 System HttpApi 的独立宿主使用 `NullDashboardChangeNotifier`，避免 ERP Application 因缺少大屏基础设施而 DI 失败。
- [x] 采购收货状态补齐 `OPEN → PARTIALLY_RECEIVED → RECEIVED`，部分收货订单可以继续创建后续收货单。
- [x] 请购 / 采购订单 Workflow 启动变量不再跨物料、跨 UOM 汇总 `totalQuantity`。请购 Business Contract 移除该变量并升为 `contractVersion=2`；旧已发布 v1 仍使用自身 Contract Snapshot，不改历史版本。
- [x] 采购订单 `totalAmount` 保留，因为一张采购订单只允许单一 `currencyId`，该金额具备明确币种上下文。
- [x] ERP 币种被供应商报价或采购订单引用后禁止修改编码，防止历史单据币种标签漂移。
- [x] `System.Application.Contracts` 与 `Hui.Core.ERP.Application` 本轮均 build 0 warning / 0 error；ERP Admin / System HttpApi 最终 build 仍受当前执行环境 NuGet `ConfigurationDefaults path1=null` 阻塞。


## 2026-10-03 ERP 单据联查与来源模型第二版

- [x] 保留 `GET /api/v1/admin/erp/documents/{type}/{id}/relations` Graph 契约，继续支持 `upstream / downstream / both`、深度、Planned / Effective / Voided、行级数量金额和库存流水下钻。
- [x] 修正第一版“所有分录转换统一写 `erp_document_relation`”的容量假设。单据头千万级时，分录转换边会按平均行数和链路环节成倍放大，全局宽关系表可能轻易进入数亿级。
- [x] 新采购链改为“直接来源优先”：报价行直接保存 `inquiry_item_id`；单来源询价行保存 `source_request_item_id`；采购订单行直接保存 `quotation_item_id` 和单一 `source_request_item_id`。
- [x] 只有多来源合并时才写目标业务专属窄 Link：`erp_inquiry_item_link`、`erp_purchase_order_item_link`。Link 只保存目标行、来源行、关联数量和审计字段，不重复保存单号、行号、目标单据类型等可 JOIN 数据。
- [x] 请购行和报价行增加 `ordered_qty`。来源候选直接使用 `原数量 - ordered_qty`，不再在保存路径对大关系表 `SUM(related_qty)`。
- [x] 采购订单审批通过时，在 Workflow V2 同一事务内对请购/报价来源做条件更新并反写 `ordered_qty`；并发超量时直接回滚审批完成，避免两个草稿同时审批导致来源超量。
- [x] 新增轻量 `erp_conversion_rule`，登记 Source/Target、Direct/Mixed 来源模式、Push/Pull、Split/Merge 和数量控制方式。字段映射继续由业务 C# 负责，不提前实现大型 BOS 转换引擎。
- [x] 新增 `GET /api/v1/admin/erp/documents/conversion-rules`，供客户端判断允许的上下游转换能力。
- [x] `ErpDocumentRelationQueryService` 改为统一查询门面；采购关系由 `ErpProcurementRelationResolver` 从直接来源与专属 Link 解析，收货/入库/销售/财务继续读取各自业务事实。
- [x] 旧 `erp_document_relation` 不再有新的采购写入。`096_erp_conversion_source_model.sql` 会将历史采购关系一次性回填到新字段/Link；运行时 QueryService 不再读取旧表，避免编辑迁移前草稿后出现陈旧双事实源。旧表暂仅保留数据库观察期，后续确认无回滚需求再下线。
- [x] `095_capacity_and_erp_relation_query.sql` 保留联查/流水索引；`096_erp_conversion_source_model.sql` 已登记 DbInit。
- [x] 旧 `erp_document_relation` 不再有新的采购写入。`096_erp_conversion_source_model.sql` 将历史采购关系一次性回填到新字段/Link；运行时 QueryService 不再读取旧表。后置 `103_drop_legacy_erp_document_relation.sql` 已负责迁移完成后删除旧表。

后续新业务原则：常规 1:1 / 1:N 下推直接在目标行保存来源行；只有真正 N:M 合并来源才增加目标业务专属 Link；来源执行量在业务生效点事务反写；统一 Graph 查询服务屏蔽物理存储差异。退货、应收、发票、预算、制造/MES 继续沿用该规则。


## 2026-10-03 E4 预算事实层第一版

- [x] 按正式详细方案落地 `erp_budget / erp_budget_line / erp_budget_commitment / erp_budget_flow`。物理上四表，业务上仍是“预算池（版本头+额度行）/业务占用/只追加流水”三类事实，不回退到旧式万能预算表。
- [x] 预算版本状态为 `DRAFT → PUBLISHED → CLOSED`。草稿可维护额度行，发布后冻结；项目和年度作为版本身份，创建后不能通过编辑迁移到另一个版本域。
- [x] 同组织+项目+年度版本号创建使用 PostgreSQL 事务 advisory lock 串行，避免并发创建拿到相同 `version_no`；组织级预算对 `project_id IS NULL` 单独处理。
- [x] 额度行保存 `approved_amount / reserved_amount / executed_amount`，可用额度固定为 `approved - reserved - executed`。列表采用“分页预算头 + 一次批量加载本页额度行”汇总，不做 N+1 SUM。
- [x] Commitment 支持 `reserve / execute / release`。占用只允许已发布预算；执行时 `reserved -= amount`、`executed += amount`；释放只减少 reserved；未结清 Commitment 会阻止预算关闭。
- [x] 额度变更按 `budget_line` 行锁串行，并使用条件更新兜底，两个并发业务项不能同时花掉最后一份额度。
- [x] `erp_budget_flow` 只追加，使用 `command_id + budget_line_id + event_type` 防重复。并发重放会在拿锁后再次检查流水；同 command 不同参数会拒绝，不把唯一约束异常当正常幂等。
- [x] 新增 Admin API：预算分页/详情/保存/发布/关闭、额度占用、Commitment 分页、执行/释放、预算流水分页。
- [x] 权限口径：页面 `erp.budget`；发布 `erp.budget.publish`；占用/执行/释放 `erp.budget.execute`。`seed/078_erp_budget_permissions.sql` 已登记，AdminWeb 菜单待预算页落地后绑定，不提前创建空菜单。
- [x] `111_erp_budget.sql` 已登记 DbInit；Executive Dashboard 的 Budget availability 已从 unavailable 改为 available。
- [ ] 第一版暂不自动接采购订单、合同、付款申请或实际付款。预算“何时 reserve、何时 execute”必须按业务确认点逐链路确定，避免下单和付款重复执行预算。
- [ ] 定向 HttpApi Compile 当前仍在依赖解析阶段被共享 `project.assets.json / NETSDK1060 path1` 阻塞，未进入本轮源码编译。本轮未执行 DbInit / seed。


## 2026-10-04 RFQ 供应商邀请与报价版本第一批

- [x] 新增 `erp_inquiry_supplier`，RFQ 从“只有询价头/行”推进为明确选择供应商后发布；发布至少要求一个当前组织有效供应商。
- [x] `erp_inquiry` 增加 Revision，询价保存、供应商维护和发布开始使用并发版本保护。
- [x] 报价从“一供应商一 RFQ 只能一张”调整为版本链：`version_no + supersedes_id`；同一供应商只允许一份 DRAFT，新版本提交后旧 SUBMITTED 转 `SUPERSEDED`。
- [x] 报价补 `source/submitted_by/revision`，只允许已发布、未过截止时间、仍有有效邀请的供应商报价。
- [x] RFQ 详情返回供应商邀请及响应状态；报价列表/详情返回版本和 Revision。
- [x] 新增供应商轻量 Options，供 RFQ 邀请和其他编辑场景逐步退出 `pageSize=500`。
- [x] 新增 `112_erp_rfq_supplier_quote_version.sql` 并登记 DbInit；历史报价迁移为邀请事实，旧单报价唯一约束替换为版本唯一约束。
- [ ] Comparison / 逐行 Award、split award 与定标事实留给 Core-02。
- [ ] PartnerPortal decline / 外部报价后续复用本轮邀请和报价版本事实，不在 Admin 接口中伪造外部门户身份。

验证：DbInit Build 成功；ERP Admin HttpApi 已编译通过本轮改动文件，最终仍被当前工作区 `ErpBudgetAdminService.cs` 两个既有 `CS1593` 阻断，本轮未修改预算代码。

