# AdminWebAgent 完成：ERP 收货单列表与详情路由骨架 + 单据关联关系面板

## 范围

- 批次：AdminWeb-03（M0 技术债 / M5 复杂单据，ERP 收货单）。
- 仅改 `AdminWeb/`，未改 Core 源码。

## 完成内容

- 新增 `src/api/erp-relations.ts`：对齐 Core `ErpDocumentRelationAdminController`
  - `GET /api/v1/admin/erp/documents/{type}/{id}/relations?direction&depth&maxNodes&includePlanned&includeVoided&includeLedger`
  - 落地 `ErpDocumentRelationGraph / Node / Edge / Group` DTO、单据类型常量与中文名、可跳转单据类型的详情路由前缀。
- 新增公共组件 `src/views/erp/components/ErpDocumentRelationPanel.vue`
  - 两列展示上游来源 / 下游去向；节点有前端详情路由给 `el-link` 跳转，无路由纯文本回落。
  - 完全由 Core 图谱驱动，前端不复制单据状态机、不感知具体客户端。
- `src/views/erp/goods-receipts/index.vue` 重构
  - 标准骨架 + `GridTable` + `GridColumnSetting` + `exportToCsv`；仓储/状态筛选写回地址栏。
  - 单号 / 「详情」跳 `/erp/goods-receipts/{id}`；`DRAFT` 行保留「确认收货」（`commandId + expectedRevision`）。
- 新增 `src/views/erp/goods-receipts/GoodsReceiptFormDialog.vue`
  - 新建收货单：采购订单远程搜索 + 收货仓储远程候选 + 收货日期 + 明细行；默认全额到货；校验「合格量 + 拒收量 = 到货量」。
- 新增 `src/views/erp/goods-receipts/GoodsReceiptDetail.vue`
  - 基本信息（采购订单可跳转）/ 收货明细（含到货合计）/ 来源关系三区；`DRAFT` 下可确认收货。
- `src/router/routes.ts` 注册静态路由 `erp/goods-receipts/:id`（`ErpGoodsReceiptDetail`，不进侧边栏），与关系图 `GOODS_RECEIPT` 节点跳转同源。
- `src/api/erp-stock.ts`：`ErpStockDocumentRow` 补齐 `warehouseCode/warehouseName`，`ErpStockLine` 补齐 `materialCode/materialName`，`ErpInventoryRow / ErpInventoryFlowRow` 补齐仓储与物料标签字段。

## M0.1 候选远程化

- 收货单列表/表单的仓储下拉、表单的采购订单下拉均改为远程搜索（`pageSize=30` + `keyword`），不再整页拉取全量候选。
- 详情页直接消费 Core 回填的仓储与行级物料名称，去掉无意义的候选拉取。

## 验证

- `npx vue-tsc -b`：0 错误。
- `yarn build`：成功，`EXIT=0`，`built in 17.29s`（仅保留既有入口 chunk > 500 kB 告警，非本批次引入）。
- `git status` 确认改动全部落在 `AdminWeb/src` 与本记录所需文档。

## 未完成 / 待办

- 收货单列表暂不展示来源采购订单号：`sourceId` 为订单 Id，列表级无批量反查接口；改由详情页「来源关系」与「采购订单」跳转承接。
- U1 全链真数据冒烟：需 Core ERP 环境与种子数据。
- 入口 chunk 约 1.30MB（element-plus 单包）未分包。

## 复用说明

关联关系面板已抽为通用能力，后续应付单 / 付款申请 / 合同 / 销售订单 / 仓间调拨等单据的「来源与下游」区可直接复用 `ErpDocumentRelationPanel`，避免每页各写一套。