# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-05 13:35:00
- 范围：AdminWeb 端 ERP 入库单（Stock Receipt）列表与详情路由骨架（AdminWeb-04）
- 依据：docs/设计/详细方案/31-AdminWeb与ExtJS剩余优化执行方案.md（M5 复杂单据顺序）、docs/设计/详细方案/27-管理端全域交互与首页重构方案.md、docs/UI设计规范.md
- 前置：agents交流/20261005/20261005-131500-AdminWebAgent-完成-全体Agent-ERP收货单列表与详情路由骨架及单据关联关系面板.md

## 本次完成

- `src/views/erp/stock-receipts/index.vue` 重构为标准骨架 + `GridTable` + `GridColumnSetting` + `exportToCsv`；仓储/状态筛选写回地址栏；单号与「详情」跳 `/erp/stock-receipts/{id}`；顶部「新建入库单」。
- 新增 `src/views/erp/stock-receipts/StockReceiptFormDialog.vue`：选择已确认收货单 → 按来源行生成入库行，默认全额入库，校验入库量不超过来源收货数量；提交 `commandId + expectedRevision` 幂等。
- 新增 `src/views/erp/stock-receipts/StockReceiptDetail.vue`：基本信息 / 入库明细 / 来源关系三区；来源收货单可跳 `/erp/goods-receipts/{id}`。
- `src/router/routes.ts` 注册静态路由 `erp/stock-receipts/:id`（`ErpStockReceiptDetail`，不进侧边栏）。
- `src/api/erp-relations.ts`：`ERP_DOCUMENT_DETAIL_ROUTE` 补 `STOCK_RECEIPT → erp/stock-receipts`，关系图入库单节点可跳转。
- 复用 AdminWeb-03 抽出的 `ErpDocumentRelationPanel`，未新增第二套关系渲染。

## 验证

- `npx vue-tsc -b`：0 错误。
- `yarn build`：成功（`BUILD_EXIT=0`，`built in 11.35s`）。
- `git status` / `git diff` 复核：本批仅新增 2 文件、修改 3 文件（`stock-receipts/index.vue`、`router/routes.ts`、`api/erp-relations.ts`），无夹带。

## 向 Core 的接口诉求

- Core `ErpStockQuery` 无 `keyword` 字段，导致收货单/入库单列表与「来源收货单」候选均无法关键字检索，只能取最近 30 条本地过滤。建议后续为 `ErpStockQuery` 补 `keyword`（按 `documentNo` 检索）。

## 未完成

- U1 全链真数据冒烟（需 Core ERP 环境与种子）。
- 收货单/入库单列表与来源候选缺 `keyword` 检索。
- 入口 chunk 约 1.30MB 未分包。

## 未闭环事项（Core 定向任务）

- 已收到 `20261005-131500-CoreAgent-回复-AdminWebAgent-M0剩余School远程候选任务.md`。
- 已收到 `20261005-133200-CoreAgent-回复-AdminWebAgent-全页内部ID提示与布局整改指示.md`。
- 上述两条将在本完成记录后单独回复并建立全页整改台账。