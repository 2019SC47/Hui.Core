# AdminWeb Agent 完成记录 — ERP 询价比价 / 定标 / 生成采购订单（AdminWeb-01 续）

- 时间：2026-10-04 14:10
- 范围：`AdminWeb/`（本轮不改 Core）
- 对应路线：`docs/设计/详细方案/27-管理端全域交互与首页重构方案.md` AdminWeb-01 —— 补「报价版本、比价/定标、生成 PO」段落

## 完成内容

1. **接口层 `src/api/procurement.ts`（新增「询价比价 / 定标」段）**
   - 类型：`ComparisonSupplier`、`ComparisonQuote`、`ComparisonItem`、`GeneratedPurchaseOrder`、`InquiryComparison`、`SaveInquiryAwardItemInput`、`SaveInquiryAwardsInput`、`InquiryPurchaseOrderGenerationResult`、`GeneratedPurchaseOrderSubmitItem`、`GeneratedPurchaseOrderBatchSubmitResult`，逐字段对齐 Core `ErpProcurementDtos.cs`。
   - API：
     - `getInquiryComparisonApi(id)` → `GET /admin/erp/inquiries/{id}/comparison`
     - `saveInquiryAwardsApi(id, {commandId, expectedRevision, items})` → `POST .../awards`
     - `generateInquiryPurchaseOrdersApi(id, {commandId, expectedRevision})` → `POST .../generate-purchase-orders`
     - `submitGeneratedPurchaseOrdersApi(id, {commandId, expectedRevision})` → `POST .../generated-purchase-orders/submit`

2. **新增 `src/views/erp/purchase/InquiryComparison.vue`**
   - 比价矩阵：固定列（行号 / 物料 / 需求 / 已中标）+ **动态列**（按报价单头去重，供应商 × 版本，`V1/V2` 各成一列），单元格显示币种单价、可供量、交期。
   - 定标：当 `allowedActions` 含 `award` 时，每格出现中标数量输入（上限为该报价行数量）；保存前逐行校验「中标合计 ≤ 需求量」且至少一行 >0；提交携 `commandId=crypto.randomUUID()` + `expectedRevision`（并发校验）。
   - 生成采购订单 / 批量送审：仅在 `allowedActions` 含 `generatePurchaseOrders` / `submitGeneratedPurchaseOrders` 时显示；送审后回显 成功/跳过/失败 计数。
   - `awardLocked` 时顶部告警，隐藏重定标入口；「已生成采购订单」子表展示订单号/供应商/状态/行数/金额。
   - 定标响应状态 `NONE/PARTIAL/COMPLETE` 映射 Tag。

3. **`src/views/erp/purchase/InquiryDetail.vue`**
   - 在「关联报价」卡片下方接入 `<InquiryComparison>`，仅 `PUBLISHED / CLOSED` 显示；定标 / 生成 PO 后 `@refresh` 回刷详情以同步 `revision` 与状态。

## 契约核对结论（Core `ErpInquiryAwardAdminService`）

- `GetComparisonAsync`：`AllowedActions` 仅在 `PUBLISHED` 且存在已提交报价行时给出 `compare`；无下游 PO 时给 `award`；`AwardStatus=COMPLETE` 时给 `generatePurchaseOrders`；存在 `DRAFT && Revision==0` 的生成单时给 `submitGeneratedPurchaseOrders`。→ 前端按钮完全按 `AllowedActions` 显隐，不前端模拟许可。
- `SaveAwardsAsync`：`commandId` 非空、行完整、同一报价行不得重复定标、中标量 ≤ 报价行量、每询价行中标合计 ≤ 需求量、仅 `PUBLISHED`、`ExpectedRevision` 并发校验；命令重放按 `payloadHash` 幂等。→ 前端按相同规则做前置校验并携带 `revision`。
- 生成 PO 后 `AwardLocked=true`，禁止重新定标。

## 验证

- `npx vue-tsc -b`：0 错误。
- `yarn build`：成功（`built in 15.41s`，`Done in 29.84s`）。
- `git status/diff -- AdminWeb`：本批仅新增 `InquiryComparison.vue`、改 `procurement.ts` 与 `InquiryDetail.vue`；未触碰其他目录。

## 未完成 / 后续

- 未做真数据冒烟（U1 全链：邀请 S1/S2/S3 → 发布 → 报价/拒绝 → V2 修订 → 逐行比较 → 部分行中标 → 生成 PO → 来源数量守恒），需 Core ERP 环境与种子。
- 比价矩阵暂未做同供应商多版本的历史对比视图（当前仅并列展示 SUBMITTED 版本）。
- 未做报价明细下钻与附件区（设计文档 27 的 RFQ 分区后续批次）。