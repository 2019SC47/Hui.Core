# ERP 第一阶段落地方案

> 2026-10-03说明：本文保留当时“第一阶段不做供应商门户”的历史范围。当前目标已新增独立 [PartnerPortal](详细方案/21-PartnerPortal详细方案.md)；PartnerPortal 通过 Partner API 与 ERP 协作，不改变本文采购库存业务事实归 ERP 的边界。

本文件细化《ERP完整开发方案》的第一阶段。旧 `ERP_A` 和 `ESMS_CP` 只用于核对业务场景；PEMS 的表、状态、接口和权限均重新设计。单据流转关系以《ERP单据流转关系设计》为先决设计。对应字段与约束见 `Core/docs/设计/ERP第一阶段建表草案.sql`。其中 E1 和 E2A 已分别形成 `Core/sql/066_erp_master_data.sql`、`Core/sql/068_erp_purchase_draft.sql` 并注册 DbInit；尚未在数据库执行，其余表仍是评审草案。

## 1. 交付边界

第一阶段交付一条可追溯的采购库存链：基础资料 → 请购审批 → 询价及内部录入报价 → 采购订单审批 → 分批收货 → 确认入库 → 库存余额与流水 → 应付及付款申请审批。

模块使用 `businessSystemCode=erp`，表使用 `erp_*`，管理接口统一为 `/api/v1/admin/erp/*`。AdminWeb 与 ExtJS 共用逻辑菜单、权限码和 Core API。ERP 业务记录按 `org_id` 隔离；平台用户、组织、员工、权限、Workflow、Storage 和通知不在 ERP 重建。

本期不接真实银行支付，不产生会计凭证，不做多账套、税、批次、库位、单位换算、供应商门户或 MES。付款申请“批准”只代表内部授权，不代表已付款。余额只记数量，不计算移动平均成本。

## 2. 从旧系统吸收的业务事实

`ERP_A` 的采购链包含请购、询价、采购单及明细级来源追溯；`ESMS_CP` 的请购、采购、验收对象也体现主单与行项目分层。PEMS 保留这些业务事实，但不移植 Oracle 序列、字符状态码、冗长通用关系表和旧流程模型。

单据来源统一记录在 `erp_document_relation`，允许请购行与询价行、采购订单行分拆或合并。收货、入库等需要并发校验的业务行保留直接上游 ID，关系表同时记录对应的直接边。直采订单允许无询价来源，但必须由采购员写明 `direct_purchase_reason`。

## 3. 模块与实施批次

| 批次 | 内容 | 可交付结果 |
|---|---|---|
| E1 | 项目、供应商、客户、单位、币种、物料分类、物料、仓库 | 同组织唯一编码、启停及引用校验；客户先作为资料 |
| E2 | 请购、询价、报价、订单 | 明细来源、剩余可采购数量、审批状态一致 |
| E3 | 收货、库存单、余额、流水 | 分批收货、一次确认、入库和余额可核对 |
| E4 | 应付、付款申请、Dashboard、两端联调 | 应付来源可追溯，申请金额不超未申请余额 |

E1 不等待 Workflow V2。E2 的保存和草稿查询可先做；请购、订单、付款申请 `submit` 必须等 V2 Runtime Core 与 Business Bound 生命周期可用后开放。未接通前不借用 V1，也不伪造 `Approved` 状态。

## 4. 数据模型

### 4.1 通用约束

- 主键为应用生成的 UUID v7；单号独立于主键，由服务端生成并以 `(org_id, document_no)` 唯一约束防重。允许号段出现空洞，不依赖单号表达事务顺序。
- 业务时间使用 `timestamptz`，计划日期使用 `date`；数量 `numeric(18,4)`，单价与金额 `numeric(20,4)`，入库数量必须为正。
- 每个业务主单保存 `org_id`；子表通过主单归属组织。查询、更新、删除按当前 Token 组织过滤，并在创建时校验引用对象属于同一组织。跨组织调拨留到后续。
- 所有主数据以 `enabled` 停用；被业务单据引用后不得硬删。单据用 `status` 控制生命周期，不硬删已提交或已确认记录。
- 数据库保留主键、业务唯一键、正数和非负约束；跨表来源、组织一致性、可用量由应用服务在同一 `IUnitOfWork` 中校验。默认不加物理外键。
- 附件经业务保存接口绑定平台 `file_relation`。ERP 不存二进制，也不开放客户端自由指定业务对象的通用 attach。

### 4.2 表组

| 表组 | 表 | 关键关系 |
|---|---|---|
| 基础资料 | `erp_project`、`erp_supplier`、`erp_customer`、`erp_uom`、`erp_currency`、`erp_material_category`、`erp_material`、`erp_warehouse` | 单位与币种跨组织共用；其余按组织隔离。物料第一阶段只有一个库存/采购单位 |
| 请购 | `erp_purchase_request`、`erp_purchase_request_item` | 行记物料、需求数量、需求日期和规格快照 |
| 询报价 | `erp_inquiry`、`erp_inquiry_item`、`erp_supplier_quotation`、`erp_supplier_quotation_item` | 询价行可由多条请购行分配；报价行引用询价行，同一供应商对同一询价行只保留一条当前报价 |
| 采购 | `erp_purchase_order`、`erp_purchase_order_item` | 行可按明细选择报价；有请购来源时通过关系边记录实际占用，保存供应商、物料、单位、价格快照 |
| 收货 | `erp_receipt`、`erp_receipt_item` | 行引用采购订单行；确认收货只累计验收数量，不改库存 |
| 库存 | `erp_stock_document`、`erp_stock_document_item`、`erp_stock_balance`、`erp_stock_transaction` | 采购入库行引用收货行；每个确认行产生唯一流水，调拨产生出入两腿 |
| 应付 | `erp_payable`、`erp_payment_request`、`erp_payment_request_item` | 每个采购入库行至多生成一笔应付；申请行引用应付并占用可申请金额 |
| 流转关系 | `erp_document_relation` | 明细级直接边，支持拆分、合并、跨级生成和撤销留痕 |

第一阶段共 26 张表。`erp_stock_count` 与 `erp_stock_count_item` 留在库存第二小轮；与盘点相关接口在表和差异过账完成后启用。

## 5. 关键状态和动作

### 5.1 请购与订单

请购：`DRAFT → PENDING_APPROVAL → APPROVED / REJECTED / RETURNED / TERMINATED`；草稿可取消，已批准但尚无下游占用可关闭。采购订单同样先审批，批准后进入 `OPEN → PARTIALLY_RECEIVED → RECEIVED`；取消只适用于未确认收货的草稿或未履约订单。下游已发生时不通过回退状态抹除历史，应走后续退货/冲销能力。

询价：`DRAFT → PUBLISHED → CLOSED`；报价：`DRAFT → SUBMITTED → CLOSED / CANCELED`。第一版由内部采购员录入报价，按报价明细行选价，选中的数量由有效关系边汇总。一张询价可从不同供应商的报价行生成采购订单。所有有请购来源的订单行都记录请购占用边；无请购来源的紧急直采需填写原因。

审批状态由 Workflow V2 回调推动。`submit` 在同一业务事务内锁定单据和明细、提交 Workflow；失败整体回滚。批准回调只做条件状态更新，不在 ERP 自己生成第二套审批记录。正式业务与流程关联使用 `wf_business_link`；ERP 主单只存业务状态和 `revision`，不重复保存 Workflow 实例或版本 ID。

### 5.2 收货与库存

收货单 `DRAFT → CONFIRMED`。确认时按订单行原子增加 `received_qty`，条件是 `received_qty + 本次数量 <= ordered_qty`；同一收货单重复确认必须失败或返回已确认结果，不得重复累计。收货可分批，尚未入库的已收货数量通过行上的 `stocked_qty` 核对。

采购入库单 `DRAFT → POSTED`，行必须引用已确认的收货行。过账时原子增加 `receipt_item.stocked_qty`、更新或插入 `erp_stock_balance`、写 `erp_stock_transaction`，并生成对应应付，全部置于同一 `IUnitOfWork`。唯一键 `(document_item_id, leg)` 防止重复流水。收货与入库之间可以有时间差。

出库不能把余额扣成负数：按 `(org_id, warehouse_id, material_id)` 条件扣减并检查影响行数。调拨的出、入两腿及两条流水同一事务。调整单需写明原因；盘点差异走后续盘点单，不直接改余额。

### 5.3 应付与付款申请

本期仅采购入库形成应付，金额为入库数量 × 订单行含税单价快照；无汇率换算，订单与应付同币种。付款申请行占用应付未申请金额，提交时在事务中原子增加 `requested_amount`；驳回或撤销释放占用，批准后保持占用，待后续真实付款模块再形成 `paid_amount`。不同币种不得混入同一付款申请。

## 6. API 与权限

沿用《ERP完整开发方案》第 5–12 节路由。列表统一 `PageResult<T>`；详情包含主单、明细、来源单号和可操作状态，不返回数据库实体。保存主单和明细走一次接口与事务，客户端不得逐行写库。业务错误沿用 Core 的 ABP 错误语义和 `X-Trace-Id`。

首批菜单与页面权限：`erp.master.*`、`erp.purchase.request`、`erp.purchase.inquiry`、`erp.purchase.order`、`erp.purchase.receipt`、`erp.inventory.*`、`erp.finance.payment-request`。普通 CRUD 继续页面级权限；请购、订单、付款申请的提交与库存过账属于独立高风险动作，正式 Action Code 分别为 `erp.purchase.request.submit`、`erp.purchase.order.submit`、`erp.finance.payment-request.submit`、`erp.inventory.post`。接口的 `sys_api_action` 与菜单/动作码需同步配置，不仅靠前端隐藏按钮。

`GET /api/v1/admin/erp/purchase-orders/{id}/relations` 基于 `erp_document_relation` 批量查询上游请购、询报价和下游收货、入库、应付、付款申请；不对每一行循环查库。统一关系查询见《ERP单据流转关系设计》。第一阶段 Dashboard 只返回真实表统计，不构造模拟数据。

## 7. 验收与后续

用同一组织的两名内部员工验证：创建资料；请购审批；一张请购经询价生成订单；订单分两次收货；第一笔收货分两次入库；重复确认无额外余额/流水/应付；库存余额等于流水净和；另一组织不能读取或操作这些单据；付款申请超额被拒，驳回后额度恢复。AdminWeb 与 ExtJS 使用同一 API 和权限码完成流程。

按批次把已确认的表转为正式 `Core/sql` 迁移并登记 DbInit；每批做对应 Build、迁移验证和业务链测试。E2A 已开放草稿读写、Planned 来源分配、询价发布和报价提交；询价与报价的直接边在对应动作中转 Effective。订单来源边仍为 Planned，待 Workflow V2 W2 接入后在审批提交时校验额度并转 Effective。
