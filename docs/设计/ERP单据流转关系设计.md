# ERP 单据流转关系设计

这是 ERP 第一阶段的优先设计项。参考旧 `ERP_A/outputs/modules/scm/relations/sql/MW_BIZ_RELATION_CreateTable.sql` 的明细级直接关系、主单汇总和防重思想，但重新设计为 PEMS 的 PostgreSQL、UUID v7 与组织隔离模型。建表定义见 `Core/docs/设计/ERP第一阶段建表草案.sql` 中的 `erp_document_relation`。

## 1. 职责

`erp_document_relation` 记录业务动作形成的**直接边**，用于从任意单据或明细查询上下游、展示流转图、核对分拆/合并数量。它不取代请购、订单、收货、库存、应付等业务表；这些表仍各自保存状态和账务事实。

一张订单可以来自多个请购明细；同一请购明细也能分批进入不同询价或订单。关系表允许多对多，不要求业务行只保存一个来源 ID。跨级生成直接记录实际来源边，不补不存在的中间单据。例如直接采购记 `PURCHASE_REQUEST_ITEM → PURCHASE_ORDER_ITEM`，不虚构询价。

## 2. 一条边的结构

| 字段 | 含义 |
|---|---|
| `org_id` | 当前业务组织；一条边两端必须属于同一组织 |
| `source_document_type/id/no` | 来源主单类型、ID 和写入时单号快照 |
| `source_node_type/id/line_no` | 来源节点真实类型、ID 和展示行号；主单级节点的 node ID 等于 document ID |
| `target_document_type/id/no` | 目标主单类型、ID 和单号快照 |
| `target_node_type/id/line_no` | 目标节点真实类型、ID 和展示行号 |
| `link_type` | `DERIVED_FROM`、`FULFILLS`、`ACCRUES` 或 `APPLIES`，表达业务含义 |
| `related_qty` | 本次来源到目标的数量分配；无数量含义时为空 |
| `related_amount/currency_id` | 本次金额分配及币种；无金额含义时为空 |
| `effective_at` | 为空是 Planned 草稿分配；非空且未作废是 Effective 正式关系 |
| `voided_at/by/reason` | 撤销边的记录；保留历史，不物理删除 |

`node_type` 用稳定的 ERP 实体编码，例如 `PURCHASE_REQUEST_ITEM`、`INQUIRY_ITEM`、`SUPPLIER_QUOTATION_ITEM`、`PURCHASE_ORDER_ITEM`、`RECEIPT_ITEM`、`STOCK_DOCUMENT_ITEM`、`PAYABLE`、`PAYMENT_REQUEST_ITEM`。它明确指向哪张业务表，避免旧方案中同一业务 Type 下的 `ITEM_ID` 实际来自不同表却无法辨别。

`document_type` 是业务单据类型，独立于 `node_type`。未来合同申报的多个不同明细表可使用同一个 `CONTRACT_APPLICATION` 主单类型，但各自有不同节点类型。

不设置旧 `TRACE_ID`。多条请购链汇入同一采购行、或一条请购拆到多个订单时，单个 trace ID 的归属会歧义。关系查询从实际起点按直接边扩展，使用索引和批量前沿查询；已访问节点去重，限制层数与结果量。

## 3. 第一批边与写入时机

| 来源 → 目标 | 类型 | 写入时机 | 分配值 |
|---|---|---|---|
| 请购行 → 询价行 | `DERIVED_FROM` | 询价发布 | `related_qty` |
| 询价行 → 报价行 | `DERIVED_FROM` | 报价提交 | 报价数量 |
| 报价行 → 采购订单行 | `DERIVED_FROM` | 采购订单提交审批 | 订单数量 |
| 请购行 → 采购订单行 | `DERIVED_FROM` | 所有有请购来源的采购订单提交审批 | 实际占用的请购数量 |
| 采购订单行 → 收货行 | `FULFILLS` | 收货确认 | 实收数量 |
| 收货行 → 采购入库行 | `FULFILLS` | 入库过账 | 入库数量 |
| 采购入库行 → 应付 | `ACCRUES` | 入库过账并形成应付 | `related_amount` |
| 应付 → 付款申请行 | `APPLIES` | 付款申请提交 | `related_amount` |

第一阶段报价行仍明确引用一条询价行、收货行明确引用一条订单行、采购入库行明确引用一条收货行，以便业务校验及并发计数；关系表同时写对应边。请购到询价/采购订单允许多对多，分配数量以有效关系边之和计算，不再用单个 `request_item_id` 表达全部来源。询价不占用请购额度；订单提交审批时锁定涉及的请购明细，重算有效占用并将 Planned 边转 Effective。

草稿保存可写 `effective_at=null` 的 Planned 边，编辑时通过目标单据恢复分配；改选来源时可更新或删除 Planned 边。业务确认动作在同一 `IUnitOfWork` 中写业务表、更新数量或金额、将 Planned 边转 Effective 或批量插入正式边。Effective 边不物理删除。关系不能在业务事务提交后异步补写，也不能由前端单独提交。

## 4. 撤销与纠错

已确认收货或库存过账不通过删除关系边实现回退。未来退货、冲销会形成新的业务单据和新的反向业务边，保留原始事实。当前仅对尚无账务后果且业务允许撤销的询价、报价或订单，在同一事务中标记对应边 `voided_at`，历史查询仍能看到。

有效边唯一约束为 `(org_id, source_node_type, source_node_id, target_node_type, target_node_id, link_type)` 的部分唯一索引，条件 `voided_at is null`。同一来源与目标只保留一条有效边；再次分配在业务事务内更新该边的数量，不插入重复边。已撤销后重新提交可新建边，旧边继续留存。

## 5. 查询接口

保留 `GET /api/v1/admin/erp/purchase-orders/{id}/relations` 作为订单页面入口，并补统一的 `GET /api/v1/admin/erp/document-relations?documentType=&documentId=&direction=&depth=`。`direction` 为 `upstream / downstream / both`；`depth` 第一版上限 8。接口返回节点、直接边、来源单号与行号、数量/金额和当前业务状态，允许用户切到某个节点继续查看。

正式查询仅使用 `effective_at is not null and voided_at is null` 的边。先按 `(org_id, document_type, document_id)` 找起点，再逐层按节点 Type/ID 集合批量查相邻边。每层一次来源查询和一次目标查询，不对每行单独访问数据库。每次限制最多 500 个节点、1000 条边，超限返回明确业务错误；跨组织节点不进入结果。详情状态从对应业务表按 Type 批量投影，不在关系表冗余维护状态。

## 6. 一致性验收

- 一条请购行拆成两个询价行，再合并为一个采购订单，前后都能追溯原始数量。
- 订单分批收货、收货分批入库，每次只有一条有效直接边；重复确认不增加边、余额或应付。
- 直采没有询价边，关系图直接显示请购到订单；无请购直采以订单为链起点并显示原因。
- 撤销尚未履约的订单后，默认查询不返回失效边，历史查询仍能看到。
- 两个组织使用相同单号时查询互不串链；复杂链查询不产生逐行 N+1。
