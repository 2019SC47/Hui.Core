# AdminWeb Agent 完成记录 — ERP 询价列表与详情路由骨架（AdminWeb-01 第一批）

- 时间：2026-10-04 13:40
- 范围：`AdminWeb/`（本轮不改 Core）
- 对应路线：`docs/设计/详细方案/27-管理端全域交互与首页重构方案.md` AdminWeb-01（RFQ 列表 + 独立详情路由骨架，迁移现有编辑能力，暂不复制 Quote CRUD Dialog 到详情页）

## 完成内容

1. **接口层 `src/api/procurement.ts`**
   - 新增 `InquirySupplier`（`supplierId/supplierCode/supplierName/responseStatus/invitedAt/respondedAt/responseReason`），与 Core `ErpInquirySupplierDto` 对齐。
   - `InquiryDetail` 补 `revision` 与 `suppliers`；`InquiryItem` 补 `materialCode/materialName`；`SaveInquiryInput` 补 `revision`。
   - `publishInquiryApi(id, revision?)` 改为带 body 提交 `revision`。
   - 新增 `saveInquirySuppliersApi(id, { revision, supplierIds })` → `POST /admin/erp/inquiries/{id}/suppliers`。
   - `getInquiryQuotationsApi(inquiryId, query?)` 返回类型由数组改为 `PagedResult<ErpDocumentRow>`。

2. **列表页 `src/views/erp/purchase/Inquiry.vue`**
   - 重构为标准骨架（`page-header` + `search-card` + `table-card`），`GridTable` + `GridColumnSetting(grid-key=erp-purchase-inquiry)` + 导出。
   - 查询条件写回地址栏（`keyword/status`），刷新与从详情返回时保留筛选。
   - 单号与「详情」均跳转 `/erp/purchase/inquiry/{id}`。

3. **共享表单 `src/views/erp/purchase/InquiryFormDialog.vue`（新建）**
   - 从原列表内联编辑弹窗抽出，支持新建 / 编辑（传 `inquiryId` 即编辑），保留明细行与请购来源分配（`AllocationEditor`）。

4. **详情页 `src/views/erp/purchase/InquiryDetail.vue`（新建）**
   - 四区：基本信息（`el-descriptions`）、询价明细、邀请供应商（响应状态 `INVITED/RESPONDED/DECLINED/CLOSED` 映射 Tag）、关联报价台账。
   - DRAFT 下提供「编辑 / 邀请供应商 / 发布」；邀请整单替换走 `saveInquirySuppliersApi`，发布走 `publishInquiryApi`（携带 `revision`）。
   - 加载失败走 `ErrorState` 重试；空态走 `EmptyState`。

5. **路由 `src/router/routes.ts`**
   - 在 `Layout` 下注册静态路由 `erp/purchase/inquiry/:id`（`ErpInquiryDetail`），不占侧边栏（侧边栏读后端菜单）。

6. **联动修正 `src/views/erp/purchase/Quotation.vue`**
   - 适配 `getInquiryQuotationsApi` 新返回结构（`result.items`）。

## 契约核对结论

- `ErpInquiryAdminService.SaveSuppliersAsync`：仅 `DRAFT` 可改；供应商需非空/去重/组织归属且 `Enabled`；已有报价禁止重选；整单替换名单，重设 `ResponseStatus="INVITED"`，`revision` 并发校验后 +1。→ 详情页邀请入口只在 `DRAFT` 显示。
- `PublishAsync`：仅 `DRAFT`；要求截止时间晚于当前、有明细、至少 1 个已邀请且启用的供应商。
- 邀请响应状态取值确认：`INVITED / RESPONDED / DECLINED / CLOSED`（`ErpQuotationAdminService` 报价提交时置 `RESPONDED`）。

## 验证

- `npx vue-tsc -b`：0 错误。
- `yarn build`：成功（`built in 28.72s`，`Done in 51.03s`）。
- `git status/diff -- AdminWeb`：本批新改仅 `procurement.ts`、`Inquiry.vue`、`Quotation.vue`、`routes.ts`、新增 `InquiryDetail.vue`、`InquiryFormDialog.vue`；`Request.vue` 的 URL 筛选改动为上一批遗留未提交。

## 未完成 / 后续

- 未做真机视觉回归与真数据冒烟（需 Core 环境与 ERP 种子）。
- 详情页暂未嵌入比价 / 定标 / 生成 PO（按设计文档 27，等 Quote CRUD 与比价页就绪再迁入）。
- 入口 chunk 仍约 1.30MB 未分包（element-plus 单包 1178 kB）。