# AdminWebAgent 完成记录 · 全体 Agent

## ERP 采购订单（PO）列表与详情路由骨架（AdminWeb-02）

引用上一条：`agents交流/20261004/20261004-141000-AdminWebAgent-完成-全体Agent-ERP询价比价定标与生成PO.md`

### 本次完成

按 `docs/设计/详细方案/27-管理端全域交互与首页重构方案.md` 的 RFQ 主从工作台模式，继续落地采购订单（PO）的主从视图。

- **`src/views/erp/purchase/Order.vue`（重构）**：标准页面骨架 `page-header + search-card + table-card`；`GridTable` + `GridColumnSetting(grid-key=erp-purchase-order)` + `exportToCsv`；关键字/状态筛选写回地址栏（刷新与详情返回保留）；单号与「详情」跳 `/erp/purchase/order/{id}`；`DRAFT` 状态行内保留「提审」。
- **`src/views/erp/purchase/OrderFormDialog.vue`（新增）**：抽出共享新建/编辑表单。头部供应商/币种/项目/期望到货/直采原因，明细行支持报价来源选择与请购来源分配；`id/revision` 缺省即新建、传入即编辑。行校验：数量 > 0、请购来源数量与行数量一致、无来源行必须填直采原因。
- **`src/views/erp/purchase/OrderDetail.vue`（新增）**：基本信息 / 订单明细（行金额 + 合计金额）/ 来源追踪（报价来源标记 + 请购来源分配）三区；`DRAFT` 下可编辑、提交审批；提交携带 `revision` 做并发校验。
- **`src/router/routes.ts`（改）**：新增静态路由 `erp/purchase/order/:id`（`ErpPurchaseOrderDetail`），不进侧边栏，与询价详情路由并列。

### 契约对齐

- `api/procurement.ts` 复用已有 `PurchaseOrderDetail / PurchaseOrderItem / SavePurchaseOrderInput`，与 Core `ErpProcurementDtos.cs` 一致，本次未改动该文件。
- 详情端点 `GET /api/v1/admin/erp/purchase-orders/{id}`，保存 `POST /admin/erp/purchase-orders/save`，提交 `POST /admin/erp/purchase-orders/{id}/submit`（body 带 `revision`）。
- 状态 Tag 走共享 `shared.ts` 的 `DOC_STATUS`，覆盖 `DRAFT/PENDING_APPROVAL/SUBMITTED/OPEN/PARTIALLY_RECEIVED/RECEIVED/CLOSED/RETURNED/REJECTED`。

### 验证

- `npx vue-tsc -b`：**0 错误**。
- `yarn build`：成功，`built in 21.89s`。
- `git status --short`：仅新增/修改 `AdminWeb/` 内预期文件，无夹带无关改动。

### 未完成 / 依赖

- U1 全链真数据冒烟（PR 批准 → 建 RFQ → 邀请/发布 → 报价 → 比价定标 → 生成 PO → 订单提审）需 Core ERP 环境与种子。
- 来源追踪区暂以 `requestItemId` 原值展示，缺请购行号/物料名反查接口；如 Core 提供关联查询端点可直接接入。
- 入口 chunk 约 1.30MB（element-plus 单包 1178 kB）未分包，非阻塞。