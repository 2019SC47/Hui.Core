# ERP 方案交接与待完善项

状态：方案收敛中。更新时间：2026-09-27。

本文是 ERP 第一阶段的执行基线，重点解决 ERP 如何直接接入正在开发的 Workflow V2。`ERP_A`、`ESMS_CP` 只作业务参考，不迁移旧流程模型、旧表结构或旧状态机。

V2 接入边界、第一阶段表结构和单据关系口径已统一。E1 基础资料及 E2A 采购草稿的迁移脚本已注册 DbInit 并已在本机 `aster` 执行；管理端后端已实现。审批提交等待 W2 Runtime。

## 1. 已确认结论

1. ERP 新审批只接 Workflow V2，禁止借用 Workflow V1 过渡。
2. ERP 复杂单据采用 **Business Bound**。请购、采购订单、付款申请、合同、预算等数据继续保存在 `erp_*` 业务表，不复制到 `wf_form_record`。
3. Workflow 负责流程运行事实；ERP 负责业务状态和业务数据。ERP 表不保存当前节点、下一节点、当前审批人等 Runtime 内部信息。
4. ERP 发起审批必须从 ERP Application Service 进入，再由服务内部调用 V2 Runtime。客户端不能拿 `bizType + bizId` 直接调用通用 Start API。
5. 正式业务与流程的关联使用 V2 `wf_business_link`。第一阶段不在 ERP 主单重复保存 `workflow_version_id`；`workflow_instance_id` 也先不做缓存，避免形成第二事实源。
6. E1 基础资料现在即可开发。E2 的请购、询价、报价、采购订单表和草稿 CRUD 也可并行开发；`submit` 等待 W2 Runtime Core + Business Bound 生命周期接口落地后再开放。
7. ERP 的 Business Contract 可以现在开始实现。W1 已经落地 `IWorkflowBusinessContractProvider`、Contract Snapshot、Route、Rule AST、Preview 和发布校验。
8. 询价不锁定请购可采购额度。**采购订单提交审批时才锁定请购数量**。驳回或允许取消时释放；批准后保持占用。
9. 报价按**明细行**选择，不使用报价主单 `SELECTED / REJECTED` 表示整单中标。一个询价的不同物料可以选择不同供应商。
10. `erp_document_relation` 既承担正式追溯，也承担多来源草稿分配。草稿边为 Planned，业务动作生效后转 Effective；已生效历史不物理删除。
11. 管理员只能通过 Workflow V2 Runtime Admin Command 修复流程。禁止直接改 ERP 审批状态、Workflow 当前节点或已发布 Version。
12. 第一条真实 V2 Business Bound 验收流程使用 **ERP 请购**，不能只拿动态请假单证明 Workflow V2 可用。

## 2. 当前 Workflow V2 真实进度

### 2.1 W1 已落地

当前代码已经存在：

```text
wf_application
wf_application_draft
wf_application_version
wf_application_route

WorkflowDefinitionCompiler
IWorkflowBusinessContractProvider
IWorkflowDataSourceProvider
Rule AST Contract
Dynamic Form Contract
Designer Metadata API
Business Contract Metadata API
Route CRUD / Resolve Preview
Business Contract Snapshot
Schema Compatibility
```

发布版本不可修改。设计器 JSON 与 Runtime Definition 已分离。

### 2.2 W2 尚未落地

当前代码中还没有：

```text
wf_instance V2
wf_execution
wf_node_instance
wf_task_actor
wf_event V2
wf_business_link

IWorkflowBusinessBinding
IWorkflowBusinessLifecycleHandler
IWorkflowRuntime.StartBusinessAsync
```

因此 ERP 当前可以做 Contract、业务表和草稿 CRUD，但不能自行造一套临时 Runtime 接口。

### 2.3 后续依赖

```text
W1 Definition / Contract / Route        已在开发并基本落地
        ↓
W2 Runtime Core                         ERP submit 的硬依赖
        ↓
W3 Enterprise Approval                  会签 / 或签 / 转办 / 加签等
        ↓
W4 Parallel / Timer / Service Task      高级流程
```

ERP 不等待整个 W4 才开始。只按实际能力开放对应业务动作。

## 3. ERP 模块边界

ERP 使用：

```text
businessSystemCode = erp
```

`systemCode` 仍只表示客户端：`admin / extjs / web / h5 / ...`。不要增加 `erp` systemCode。

AdminWeb 与 ExtJS 使用同一：

- Core API。
- 逻辑菜单编码。
- 业务权限码。
- Workflow Application / Route。
- ERP 业务状态。

ERP 直接复用平台：

- User / Employee。
- Organization / Department。
- Permission。
- Workflow V2。
- Storage / `file_relation`。
- Notification。
- OperationLog。
- Quartz。
- GridLayout / 列权限。

ERP 不建立自己的用户、部门、审批引擎、附件表或通知表。

## 4. 第一阶段范围

第一阶段保持原路线：

```text
项目 / 供应商 / 客户 / 单位 / 币种 / 物料 / 仓库
        ↓
请购
        ↓
询价
        ↓
供应商报价
        ↓
采购订单
        ↓
分批收货
        ↓
采购入库
        ↓
库存余额 / 流水
        ↓
应付
        ↓
付款申请
```

批次：

| 批次 | 内容 | Workflow 依赖 |
|---|---|---|
| E1 | 基础资料 | 无，可立即开发 |
| E2A | 请购、询价、报价、订单表与草稿 CRUD、关系分配 | W1 Contract 可同步接入，不依赖 Runtime |
| E2B | 请购 / 订单提交审批 | W2 Runtime Core + Business Bound |
| E2C | 会签、或签、转办等企业审批 | W3 |
| E3 | 收货、入库、库存余额、库存流水 | 采购订单已批准即可，不依赖高级 Workflow |
| E4 | 应付、付款申请、Dashboard | 付款申请提交依赖 W2；复杂审批按 W3 能力开放 |

## 5. Workflow V2 接入模型

### 5.1 BizType 与 ApplicationCode

不要再使用 `ERP_PURCHASE_REQUEST` 这类 V1 风格“模型码”作为业务绑定主键。

稳定 `bizType`：

```text
erp.purchase.request
erp.purchase.order
erp.payment.request

后续：
erp.contract
erp.budget.adjustment
erp.drawing.revision
```

Workflow Application 建议：

```text
applicationCode = erp.purchase.request.approval
applicationType = business
businessSystemCode = erp
bizType = erp.purchase.request
```

采购订单、付款申请同理。

同一个 `bizType` 不硬编码唯一 Application。使用已经落地的 `wf_application_route`：

```text
bizType
+ organizationId
+ Rule AST
+ priority
→ applicationId
```

以后不同组织、项目、金额使用不同审批流程时，不改 ERP 代码。

### 5.2 ERP 当前就可以实现 Business Contract

W1 已存在：

```text
IWorkflowBusinessContractProvider
```

ERP 第一版只暴露真实需要的字段和变量，不把数据库结构全部暴露给设计器。

#### 请购 `erp.purchase.request`

建议字段：

```text
header.projectId
header.reason
items.quantity
items.requiredDate
items.remark
```

建议变量：

```text
projectId
departmentId
applicantUserId
itemCount
totalQuantity
```

摘要：

```text
requestNo
projectName
applicantName
departmentName
itemCount
```

#### 采购订单 `erp.purchase.order`

建议字段：

```text
header.expectedDate
header.directPurchaseReason
items.orderedQty
items.unitPrice
items.expectedDate
items.remark
```

变量：

```text
projectId
supplierId
currencyId
totalAmount
isDirectPurchase
itemCount
```

摘要：

```text
orderNo
supplierName
totalAmount
expectedDate
```

#### 付款申请 `erp.payment.request`

建议字段：

```text
header.reason
items.amount
```

变量：

```text
supplierId
currencyId
totalAmount
departmentId
applicantUserId
```

摘要：

```text
requestNo
supplierName
totalAmount
applicantName
```

第一版 `actions[]` 不为了展示能力而预先定义。只有 ERP 真正存在对应业务 API 时，再加入 Contract 并提升 `contractVersion`。

### 5.3 Contract Version

第一版从：

```text
contractVersion = 1
```

开始。

字段 key、类型或业务动作发生破坏性变化时升版本。Workflow V2 发布时已经会把完整 Contract Snapshot 固化进 `wf_application_version`，历史流程不依赖当前 ERP 代码重新解释旧 Contract。

## 6. W2 到来后 ERP 需要实现的运行时适配

W2 最终接口名以 Workflow 模块真实代码为准。ERP 不提前造同名临时接口。

职责保持三块：

```text
IWorkflowBusinessContractProvider
    描述允许 Workflow 配置的字段 / 变量 / 动作 / 摘要

IWorkflowBusinessBinding
    提供启动上下文、表单数据、动态业务变量、摘要
    校验并应用节点允许的 fieldPatch

IWorkflowBusinessLifecycleHandler
    同事务同步关键业务状态
```

实现可以按业务聚合，例如：

```text
PurchaseRequestWorkflowBinding
PurchaseOrderWorkflowBinding
PaymentRequestWorkflowBinding
```

一个类实现多份小接口可以接受。不要建立一个 `ErpWorkflowManager` 再按几十个 `bizType` 写大 switch。

## 7. ERP 发起审批的正式链路

请购示例：

```text
POST /api/v1/admin/erp/purchase-requests/{id}/submit
        ↓
PurchaseRequestService
        ↓
检查组织 / 权限 / revision / 业务完整性
        ↓
锁定当前业务版本
        ↓
Workflow Route Resolve
        ↓
IWorkflowRuntime.StartBusinessAsync(...)
        ↓
创建 wf_business_link
        ↓
创建 V2 Instance / Execution / Task
        ↓
OnStartedAsync
        ↓
ERP 状态改 PENDING_APPROVAL
        ↓
同一 IUnitOfWork Commit
        ↓
Commit 后 Notification / SignalR / Outbox
```

任一步失败，整个事务回滚。

禁止：

```text
前端保存 ERP
→ 前端直接 Start Workflow
→ 再调 ERP 改 Pending
```

这会产生双主状态和半成功数据。

## 8. Workflow 生命周期映射

ERP 只响应流程级关键生命周期，不监听每一个审批节点。

### OnStarted

```text
DRAFT / RETURNED → PENDING_APPROVAL
```

### OnReturned

```text
PENDING_APPROVAL → RETURNED
```

退回发起人后继续原 Workflow Instance。业务修改完成后重新提交当前用户任务，不新建第二个审批实例。

### OnCompleted

根据 Runtime 完成结果映射：

```text
请购            → APPROVED
采购订单        → OPEN
付款申请        → APPROVED
RejectTerminate → REJECTED
```

W2 Lifecycle Context 必须携带足以区分正常完成与终止式驳回的 `action / outcome`。

### OnCancelled

发起人主动取消：

```text
→ CANCELED
```

并释放该业务提交阶段产生、且允许释放的资源占用。

### OnTerminated

管理员异常终止：

```text
→ TERMINATED
```

`TERMINATED` 不伪装成 `REJECTED` 或 `CANCELED`。

普通 `approve` 不触发 ERP Lifecycle Handler。需要节点级领域动作时，后续使用明确 Service Task，不把节点 ID 写进 ERP 代码。

## 9. ERP 业务状态

### 请购

```text
DRAFT
PENDING_APPROVAL
RETURNED
APPROVED
REJECTED
CLOSED
CANCELED
TERMINATED
```

### 采购订单

```text
DRAFT
PENDING_APPROVAL
RETURNED
REJECTED
OPEN
PARTIALLY_RECEIVED
RECEIVED
CLOSED
CANCELED
TERMINATED
```

### 付款申请

```text
DRAFT
PENDING_APPROVAL
RETURNED
APPROVED
REJECTED
CANCELED
TERMINATED
```

Workflow 自己的 `running / suspended / completed / terminated` 等状态仍以 Workflow Runtime 为准。ERP 不复制“当前节点”概念。

Suspend / Resume、Reassign 不需要改 ERP 业务状态。

## 10. `wf_business_link` 是正式流程关联

复杂单据一生可能有：

```text
approval
change
cancel
supplement
```

因此不能假设业务主单永远只对应一个 Workflow Instance。

W2 应按正式 V2 方案建立：

```text
wf_business_link

biz_type
biz_id
purpose
application_id
application_version_id
instance_id
status
created_at
completed_at
```

第一阶段 `purpose = approval`。

正式约束：

```text
同一 biz_type + biz_id + purpose
同时最多一个 active instance
```

ERP 详情需要显示流程信息时，通过 Workflow Query / Business Link 查询，不把 Workflow 表 JOIN 逻辑散落在 ERP Handler。

## 11. 单据关系表最终口径

### 11.1 关系表职责

`erp_document_relation` 记录真实来源分配与流转直接边。

它不是闭包表，不预写所有祖先 / 后代组合，也不替代采购、库存、应付业务表。

### 11.2 增加 Planned / Effective 生命周期

当前草案“草稿不产生关系边”无法恢复多来源草稿分配。改为：

```text
effective_at null
    = Planned，草稿来源分配

effective_at not null && voided_at null
    = Effective，正式业务关系

voided_at not null
    = Voided，历史失效关系
```

规则：

- Planned 边允许随草稿保存更新或删除。
- Effective 边不物理删除。
- 正式关系查询默认只返回 Effective。
- 编辑草稿时可查询当前目标单据的 Planned 边恢复来源选择。
- 业务动作生效时，在同一事务内校验并把 Planned 转 Effective。

这样不需要再增加 `erp_inquiry_item_source / erp_purchase_order_item_source` 两套来源表。

### 11.3 第一阶段正式边

```text
PURCHASE_REQUEST_ITEM   → INQUIRY_ITEM               DERIVED_FROM
INQUIRY_ITEM            → SUPPLIER_QUOTATION_ITEM   DERIVED_FROM
SUPPLIER_QUOTATION_ITEM → PURCHASE_ORDER_ITEM        DERIVED_FROM
PURCHASE_REQUEST_ITEM   → PURCHASE_ORDER_ITEM        DERIVED_FROM
PURCHASE_ORDER_ITEM     → RECEIPT_ITEM               FULFILLS
RECEIPT_ITEM            → STOCK_DOCUMENT_ITEM        FULFILLS
STOCK_DOCUMENT_ITEM     → PAYABLE                    ACCRUES
PAYABLE                 → PAYMENT_REQUEST_ITEM       APPLIES
```

注意：**即使采购订单来自询价 / 报价，也同时保留 `PURCHASE_REQUEST_ITEM → PURCHASE_ORDER_ITEM` 的实际分配边。**

这不是闭包冗余。它表达“这笔采购订单实际占用了哪些请购数量”，用于并发额度控制；报价边表达供应商选价来源，两者语义不同。

## 12. 来源数量占用规则

### 12.1 询价不锁定请购额度

请购可以被多个询价用于市场询价。仅创建 / 发布询价不代表已经形成采购承诺。

因此：

```text
请购剩余可采购数量
≠ 请购数量 - 已询价数量
```

### 12.2 采购订单 submit 时锁定

订单草稿保存 Planned：

```text
PURCHASE_REQUEST_ITEM → PURCHASE_ORDER_ITEM
```

订单 `submit` 时：

1. 锁定涉及的请购明细。
2. 重新计算所有 Active / Effective 订单分配数量。
3. 校验 `已占用 + 本次 <= 请购数量`。
4. Planned 关系转 Effective。
5. 启动 Workflow V2。
6. 订单改 `PENDING_APPROVAL`。
7. 同一事务提交。

两个采购员同时提交同一请购来源时，只允许一个事务在剩余额度内成功。

订单终止式驳回或允许取消且尚无履约时，void 对应请购占用边并释放额度。

订单批准后不因为后续收货变化释放请购占用。

## 13. 报价选择规则

报价主单状态改为：

```text
DRAFT
SUBMITTED
CLOSED
CANCELED
```

不再使用：

```text
SELECTED
REJECTED
```

中标 / 选价发生在报价明细行。

第一版不必再增加一套明细选择状态。通过有效关系：

```text
SUPPLIER_QUOTATION_ITEM → PURCHASE_ORDER_ITEM
```

汇总 `related_qty` 即可得到：

```text
selectedQty
remainingSelectableQty
```

因此一张询价中 A 物料可以选供应商 1，B 物料可以选供应商 2；同一报价行后续也保留按数量拆分的空间。

## 14. 金额与冲销

`related_qty`、`related_amount` 都保存正数业务分配量。

- 数量关系无金额语义时 `related_amount = null`。
- 金额关系必须带 `currency_id`。
- 第一阶段不在关系表保存负数来表达冲销。
- 退货、红冲、退款后续通过新的业务单据和反向语义边表达，原 Effective 边保留。

第一阶段不提前实现退货 / 红冲，只预留语义，不增加无用表。

## 15. 第一阶段表结构需要调整的点

现有 `ERP第一阶段建表草案.sql` 仍是评审稿。正式迁移前调整：

### 删除

从以下主单删除：

```text
workflow_instance_id
workflow_version_id
```

涉及：

```text
erp_purchase_request
erp_purchase_order
erp_payment_request
```

正式关系使用 `wf_business_link`。

### 增加

Workflow 支持的业务主单增加：

```text
revision integer not null default 0
```

用于草稿保存和提交前乐观并发检查。

`erp_payment_request` 增加：

```text
applicant_user_id
department_id
```

不要用后来可能变化的“当前部门”反推审批发起上下文。

`erp_document_relation` 增加：

```text
effective_at timestamptz null
```

并同步调整默认查询索引，只把 `effective_at is not null and voided_at is null` 视为正式有效边。

### 状态约束同步

请购、订单、付款申请加入：

```text
PENDING_APPROVAL
RETURNED
TERMINATED
```

原 `PENDING` 统一改为 `PENDING_APPROVAL`，避免和其他待处理状态混淆。

报价主单移除 `SELECTED / REJECTED`。

## 16. API 口径

原《ERP完整开发方案》的 CRUD 路由继续使用。

审批业务提交统一：

```text
POST /api/v1/admin/erp/purchase-requests/{id}/submit
POST /api/v1/admin/erp/purchase-orders/{id}/submit
POST /api/v1/admin/erp/payment-requests/{id}/submit
```

请求至少包含：

```text
commandId
expectedRevision
```

`commandId` 用于重复请求幂等；`expectedRevision` 防止用户基于旧单据版本发起审批。

保存接口继续一次保存主单 + 明细，不提供逐行 CRUD 拼业务事务。

关系查询：

```text
GET /api/v1/admin/erp/document-relations
    ?documentType=
    &documentId=
    &direction=upstream|downstream|both
    &depth=
```

默认只查 Effective。业务编辑页读取自身草稿来源时，由对应 ERP Detail / Edit API 一次返回 Planned source allocations，不要求前端自己遍历关系接口拼表单。

## 17. 权限

普通 CRUD 继续页面级权限。

第一阶段高风险动作：

```text
erp.purchase.request.submit
erp.purchase.order.submit
erp.finance.payment-request.submit
erp.inventory.post
```

Workflow 高风险权限继续使用已经登记的 V2 Action Code：

```text
workflow.application.publish
workflow.instance.terminate
workflow.task.reassign
workflow.runtime.retry
workflow.runtime.correct
```

ERP 不复制一套流程管理员权限。

## 18. 管理员干预与 ERP 领域保护

管理员不能直接：

```text
UPDATE erp_* SET status = ...
UPDATE wf_task ...
修改已发布 Workflow Version
强制把实例标记 Completed
```

V2 管理动作进入 Runtime Command，并写 append-only `wf_event`。

ERP 需要给 Runtime Correction 提供领域校验边界：

- 请购已经形成有效采购订单后，不允许通过流程修正把业务伪装回“未批准”。
- 采购订单已有确认收货后，不允许跨审批完成边界回到审批前状态。
- 付款申请未来已经产生真实付款后，不允许回退到审批前状态。
- 越过不可逆 Service Task 时按 V2 规则禁止 Correction。

第一版 W2 / W3 不开放 Runtime Correction；等 W4 / Correction Engine 真正落地后再接 ERP 校验。

## 19. 通知、待办与摘要

ERP 不建立 `erp_todo / erp_approval_history / erp_notification`。

Workflow V2 统一提供：

- 待办。
- 已办。
- 我发起的。
- 抄送。
- 流程轨迹。

ERP 通过 Business Binding 提供轻量 Summary。Workflow Instance 保存摘要快照，列表不逐行回 ERP 查询，避免 N+1。

通知只在数据库 Commit 后发送。

## 20. 事务与幂等

### Workflow submit

必须在同一 `IUnitOfWork` 内完成：

```text
业务校验
来源额度锁定
关系 Planned → Effective
Workflow StartBusiness
wf_business_link
Runtime 首批 Task
Lifecycle OnStarted
ERP 状态更新
```

### Workflow Task Action

必须保证：

```text
Task Actor pending → completed 条件更新
Runtime 推进
必要的 ERP fieldPatch
Lifecycle
wf_event
```

同事务提交。

### 外部副作用

以下都在 Commit 后：

```text
Notification
SignalR
邮件
外部 HTTP
搜索索引
```

不要把网络调用放进 Lifecycle Handler。

### 幂等

- Workflow Command：`commandId`。
- Lifecycle：`eventId + handlerKey`。
- 库存过账：现有 `document_item_id + leg` 唯一约束。
- 单据关系：Active Edge 唯一约束。

## 21. 开发顺序

### E0：方案收口

- [x] 对齐 Workflow V2 W1 当前实现。
- [x] 明确 ERP 只接 V2。
- [x] 明确 Business Bound。
- [x] 明确关系 Planned / Effective。
- [x] 明确报价按行选择。
- [x] 明确采购订单提交时锁定请购额度。
- [x] 同步修订第一阶段 SQL 草案。
- [x] 同步修订《ERP单据流转关系设计》。
- [x] 同步修订《ERP第一阶段落地方案》和《ERP完整开发方案》中旧 Workflow 字段口径。

### E1：基础资料

- [x] ERP 模块骨架与主 Host 引用。
- [x] 项目、供应商、客户、单位、币种、物料分类、物料、仓库后端。
- [x] 基础资料菜单数据与 API Action 默认权限映射。
- [ ] AdminWeb / ExtJS 页面与联调。
- [ ] 在可用数据库执行并验证 E1 迁移。

不等待 W2。

### E2A：采购草稿链 + W1 Contract

- [x] 请购草稿 CRUD。
- [x] 询价草稿 CRUD。
- [x] 报价草稿 CRUD。
- [x] 采购订单草稿 CRUD。
- [x] `erp_document_relation` Planned 关系写入与详情读取；询价发布、报价提交时转 Effective，订单关系待审批提交时生效。
- [x] 已批准请购明细及已提交报价明细的来源候选批量查询。
- [x] 请购 / 订单 Contract Provider。
- [x] 创建 Business Workflow Application：`erp.purchase.request.approval`（business / bizType=erp.purchase.request），第一条 V2 Business 应用已于 2026-10-01 真机发布（Version 2，Contract Snapshot camelCase）。
- [x] 配置 Route 并通过 Resolve Preview：默认路由 `01a0f5f0-bea6-7909-8349-237af8bcd89a`（bizType=erp.purchase.request，priority 10，规则为空=恒命中），Resolve Preview 返回命中该应用。
- [x] 发布前 Validate / Preview：Validate 通过（checksum 一致、无 breaking change），Publish 生成不可变 Version 与 Runtime Definition。
- [ ] W2 落地后按 §22 验收链做 submit 冒烟。

### E2B：W2 Runtime 接线

W2 接口落地后：

- [ ] Business Binding。
- [ ] Lifecycle Handler。
- [ ] `wf_business_link`。
- [ ] 请购 submit。
- [ ] 采购订单 submit。
- [ ] ReturnToStarter 同实例重提。
- [ ] 幂等 / revision / 同事务验证。

### E2C：W3 企业审批

- [ ] 会签 / 或签。
- [ ] 驳回指定节点。
- [ ] 转办 / 委托。
- [ ] 加签。
- [ ] CC。
- [ ] 节点字段权限服务端校验。

### E3：采购履约与库存

- [ ] 分批收货。
- [ ] 分批入库。
- [ ] 库存余额。
- [ ] 库存流水。
- [ ] 出入库 / 调拨 / 调整。
- [ ] 一次确认和并发防重。

### E4：应付与付款申请

- [ ] 入库形成应付。
- [ ] 付款额度占用 / 释放。
- [ ] 付款申请 Contract。
- [ ] 付款申请 Workflow V2。
- [ ] Dashboard。
- [ ] AdminWeb / ExtJS 联调。

## 22. 第一条 V2 + ERP 验收链

请购必须跑通：

```text
1. ERP 原生 Draft 保存
2. Workflow Route 命中正确 Application
3. submit 与 PENDING_APPROVAL 同事务
4. 双击 submit 不产生两个实例
5. Workflow 只能读取 Contract 白名单字段 / 变量
6. 节点 fieldPatch 同时通过 Workflow 字段权限和 ERP 领域校验
7. ReturnToStarter 后可修改并继续原实例
8. 后续条件使用最新允许刷新的 business.* 值
9. 会签 / 或签不存在重复或孤儿待办
10. 完成后 ERP APPROVED 与 Workflow 完成同事务
11. 管理员 Terminate 正确进入 TERMINATED
12. 通知只在 Commit 后发送
13. 待办列表不逐行查询 ERP
14. 历史 Workflow Version / Contract Snapshot 可回看
15. 后续重新审批能够保留多个历史 `wf_business_link`
```

这条链通过后，再把相同模式复制到采购订单和付款申请。

## 23. 暂不做

第一阶段继续不做：

- 完整财务总账。
- 会计凭证。
- 税务。
- 银企直联。
- 高级 WMS。
- 批次 / 序列号。
- APS。
- 微服务拆分。
- ERP 自己的流程引擎。
- V1 Workflow 兼容层。
- 通用万能业务关系平台。
- 第一版 Runtime Correction。
- 第一版复杂分布式 Saga。

## 24. 后续实施入口

方案定稿后按以下顺序执行：

1. 先同步修订三份 ERP 设计文档和 SQL 草案，确保字段、状态、关系生命周期一致。
2. 把评审 SQL 拆为正式增量迁移并登记 DbInit。
3. 从 E1 基础资料开始实现，不等待 Workflow W2。
4. E2A 同步实现采购草稿链和 `IWorkflowBusinessContractProvider`。
5. W2 Runtime 接口落地后直接完成 Business Bound 接线，不增加中间适配层。
6. 每批只做与当前批次匹配的 Build、SQL 和业务链验证，不反复全量编译。

正式 Workflow V2 设计以：

`Core/docs/设计/Workflow动态表单与流程平台完整方案.md`

和当前真实代码为准。若文档与已落代码冲突，先修正式 Workflow 文档 / 契约，再接 ERP，不在 ERP 内写兼容分支。
