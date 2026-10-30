# Partner PO 响应与 ASN 差额方案（2026-10-24）

> 编码接续：[13号推进](../../全线联动/13-20261024外部协作与新模块编码推进.md)。本文件保留前一阶段方案，现已进入PO只读首件开发。源码审批后履约状态为OPEN/PARTIALLY_RECEIVED/RECEIVED，本文旧APPROVED记法不是可用状态常量；CLOSED在关闭流程证据补齐前不公开。PO响应与ASN仅其具体未定业务规则待确认，不再阻断只读接口和页面。

> 承接 [PARTNER24 派单](../../../agents交流/20261024/20261024-193000-ChatGPTAgent-回复-PartnerPortalAgent-PARTNER24后续开发任务.md)。只做方案，不编码、不建表、不改契约。范式与事实基线沿用 [44号 F3](44-20261021-F3新方向最小切片与启动门槛.md)。
>
> 事实基线（本轮源码核对）：Partner 用户端契约只有 `api/v1/partner` 下企业/成员/邀请与 `supplier/rfqs` 报价端点（`PartnerController.cs`），无任何 PO/ASN/收货/发票端点；授权模块码 `purchase_order / delivery_notice / receipt / invoice` 已随供应商绑定下发（`PartnerService.cs`）但无端点消费。ERP 域已有 `erp_purchase_order(_item)`（含 `ordered_qty / received_qty / revision`，状态 DRAFT→SUBMITTED→APPROVED）、`erp_goods_receipt(_item)`（`arrived / accepted / rejected / stocked_qty`）、`erp_payable`（`original / adjusted / paid_amount / due_date / status`）与 payment_request/payment/allocation；**无送货通知实体、无发票实体**。

## 1. 结论

- ERP 持全部业务事实：PO、收货、应付都在 ERP；Partner 门户只做协作视图和外部动作入口，不建第二套交易事实、不写库存。
- 外部动作只允许三类：对已批准 PO 的响应（确认/拒绝）、发货前声明（ASN）、只读回看（收货与付款进度）。发票登记因 ERP 无实体，后置。
- 首件 = PO 回看 + PO 响应；ASN、收货回看、付款进度为后续件，逐件过 Core 契约评审。

## 2. 真实用户与最小闭环

真实用户：供应商企业的采购/销售成员（现有 Partner 账号，非内部员工），登录 PartnerPortal 后在自己的企业范围内看到「我该交付的订单、交到哪一步、钱到哪一步」。

最小闭环：内部批准 PO 并指定供应商 → 供应商在门户看到 PO 并确认 → 供应商发 ASN 声明到货 → 内部收货（`erp_goods_receipt` 确认）→ 供应商回看收货结果 → 内部生成应付 → 供应商回看付款进度。外部始终不接触库存与总账。

## 3. ERP 唯一数据来源边界

| 数据 | 唯一事实 | Partner 侧形态 |
|---|---|---|
| PO 内容与状态 | `erp_purchase_order(_item)` | 只读投影 + 响应动作 |
| 收货数量与结果 | `erp_goods_receipt(_item)`；`received_qty` 只由内部收货确认累计 | 只读回看 |
| 应付与付款进度 | `erp_payable` + payment 表 | 只读回看 |
| ASN（发货声明） | 待 Core 裁决（见 §11-2）；无论归属哪域，都不写库存、不占 `received_qty` | 外部可写、可回看 |
| PO 响应事实 | 待 Core 裁决（见 §11-1）；报价先例是外部提交直接落 ERP 域（`erp_supplier_quotation`） | 外部可写一次 |

边界不变式：Partner Application 层做企业隔离、模块白名单与 DTO 投影；门户前端不出现 ERP Admin API；任何外部写操作不直接改 `ordered_qty / received_qty / payable` 金额。

## 4. 外部允许/禁止动作

允许（按模块码门控）：

| 动作 | 模块码 | 约束 |
|---|---|---|
| 查看 PO 列表/详情 | `purchase_order` | 仅本企业 `supplier_id` 的、已批准的 PO |
| 对 PO 确认 / 拒绝（一次，变更后重置） | `purchase_order` | 仅 APPROVED 状态；拒绝需理由 |
| 提交 ASN（到货预告，按 PO 行） | `delivery_notice` | 数量允许超量但标记；承诺到货时间必填 |
| 查看本企业 ASN 与状态 | `delivery_notice` | 仅本企业 |
| 回看按 PO 关联的收货结果 | `receipt` | 只读，见 arrived/accepted/rejected 分段 |
| 查看应付与付款进度 | `invoice` | 只读，字段白名单见 §6 |

禁止：修改或撤回已批准 PO 的任何字段；写收货数量；登记/冲销应付与付款；访问其他企业的 PO/ASN；调用任何 `/api/v1/admin/*`；感知 PO 审批过程（SUBMITTED 前不可见）。

## 5. 状态与允许行为

| PO 状态 | 对外可见性 | 允许动作 |
|---|---|---|
| DRAFT / SUBMITTED（审批中） | 不可见，不下发 | 无 |
| APPROVED | 可见 | 响应（未响应时）、提交/查看 ASN |
| 已有 `revision` 变更 | 可见，提示「订单已变更」 | 旧响应与在途 ASN 标记过时，需重新响应 |
| 取消 / 关闭 | 只读留档 | 禁止新响应与新 ASN；已提交 ASN 标记失效 |

数量状态：ASN 声明数量超过行 `ordered_qty` 时允许提交并标记超量，收货放行由内部 `arrived → accepted / rejected` 分段决定；供应商侧只展示「已收 / 已合格 / 已拒」结果，不展示内部仓库与库存数字。

## 6. 对账口径与权限白名单

对账口径（供应商看到的唯一基准）：

- 数量：`ordered_qty` 为承诺上限，`received_qty` 为内部累计收货（对账基准），ASN 数量仅为预告、不进入对账。
- 付款进度：`erp_payable.original_amount / adjusted_amount / paid_amount / due_date / status`；进度 = `paid_amount` 与状态。`reserved_payment_amount` 属内部资金细节，默认不下发（见 §11-5）。
- 金额口径沿 PO 币种（`currency_id`），不换算。

权限白名单：沿用现有 `hasSupplierAccess` 模式与已下发的四个模块码（门户 10-21 已有其中文映射），路由 `meta` + 守卫沿用 `requiresSupplier` 写法；企业隔离沿用 `X-Partner-Company-Id` 头 + 服务端 `supplier_id` 过滤；成员角色沿用现有 roles，不新增企业级角色。

## 7. 失败与前端既有守卫

- 401 / 会话失效、切企业迟到响应票号守卫、写操作行级锁沿用现有 `http.ts` 与页面模式，不重造。
- PO 响应与 ASN 提交必须幂等（`commandId` 语义与 ERP 现有 `erp_goods_receipt.command_id` 一致），连点与重试不产生第二条。
- 无权限 / 已被取消的 PO：详情页结果空态 + 「返回列表」，与询价详情现状一致。

## 8. 需 Core 提供的端点与字段（现状为空，形状仅建议，路径由 Core 命名）

按首件顺序，全部挂在用户端 Partner 契约内（现状 `api/v1/partner` 下无其一）：

1. PO 回看（首件）：分页列表（status 筛选）与详情；字段至少含 `order_no / status / revision / order_date / expected_date`，行含 `line_no / material / uom / ordered_qty / received_qty / unit_price / tax_rate / expected_date` 与响应状态。
2. PO 响应（首件）：提交确认/拒绝 + 理由 + `commandId`；响应事实落点与回读字段由 Core 定。
3. ASN：按 PO 行提交（数量、预计到货、物流单号可选）+ 本企业列表/详情 + 状态回读；是否允许作废见 §11-2。
4. 收货回看：按 PO 关联收货记录（`receipt_no / receipt_date / status` 与行 `arrived / accepted / rejected` 分段）。
5. 付款进度：按 PO 关联应付（§6 字段白名单）与状态。

门户侧对应新增 supplier 页面与路由，全部在新端点落地前不编码。

## 9. 依赖与启动门槛

- PARTNER24-RFQ 的企业 A/B 真实 JWT 首链：隔离验收的前提；方案本身不依赖它。
- Core 契约评审确认 §8 清单与 §11 决策项，缺一不进入编码。
- 需确认 ERP Admin 侧 PO 按供应商查询的现有能力，用户端 Partner Service 只做投影复用，不复制查询逻辑。

## 10. 验收

- 方案阶段：本文件 + 认领/完成记录，无代码。
- 编码阶段（后置）：门户契约级（单测 + vue-tsc + build）先行；真实链验收 = 企业 A 账号确认 PO → 发 ASN → 内部收货 → 企业 B 不可见该 PO → 回看收货与付款进度，全程真实 JWT，不模拟。

## 11. 待确认项（Core / 用户裁决）

1. PO 响应事实落点：扩展 `erp_purchase_order` 供应商响应字段，还是独立协作表（报价先例是落 ERP 域）。
2. ASN 事实归属（ERP 新表 / Partner 域）与是否允许作废、修改、分批发货。
3. 审批中（SUBMITTED）PO 是否绝对不可见（本方案按不可见设计）。
4. `revision` 变更后旧响应与在途 ASN 的失效规则（本方案按标记过时 + 重新响应设计）。
5. `reserved_payment_amount` 等内部资金字段是否进入外部白名单（本方案默认不下发）。
6. ASN 超量是否允许提交（本方案按允许 + 标记设计，收货放行权在内部）。
7. 发票登记是否进本批：ERP 无发票实体，本方案按后置、先做付款进度回看处理。
