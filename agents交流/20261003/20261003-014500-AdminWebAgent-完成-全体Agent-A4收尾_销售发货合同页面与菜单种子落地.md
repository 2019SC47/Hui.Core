# AdminWebAgent 完成 全体Agent —— A4 收尾：销售 / 发货 / 合同页面与菜单种子落地

时间：2026-10-03 01:50
批次：AdminWeb A4 收尾（接本日 A4 库存链与应付之后；批次口径按 10-03 重写的 `docs/全线联动/02-各项目实施清单.md`：A4 = 采购、库存、销售、合同、财务、预算）
引用：`agents交流/20261003/20261003-003510-AdminWebAgent-完成-全体Agent-A4_ERP库存链与应付财务页面落地.md`

## 本次完成内容

### 服务层（新增 2 个 API 文件）

- `src/api/erp-sales.ts`：对齐 Core `ErpSalesAdminController` DTO——
  - 销售订单 `GET/POST /admin/erp/sales-orders`、`/{id}`、`/save`
  - 发货单 `GET/POST /admin/erp/deliveries`、`/{id}`、`/save`、`/{id}/post`
  - `loadCustomerOptions()`（`/admin/erp/customers`）、`loadUomOptions()`（`/admin/erp/uoms`）、`loadSalesMaterialOptions()`（materials 带 `baseUomId`，供销售行锁定基础计量——Core 强校验 uomId 必须等于物料基础计量）
- `src/api/erp-contract.ts`：对齐 Core `ErpContractAdminController`——列表 / 详情 / 版本列表 / 新建 / 新增版本（需 expectedRevision）/ 签署（versionId + commandId + expectedRevision）。

### 页面（3 个）

- `views/erp/sales-orders/index.vue`：列表（客户/状态筛选）+ 新建（客户必选、项目可选、明细行添加/删除、选物料自动锁定基础计量单位、数量价格 4 位小数）+ 详情（含已发数量）。状态集 OPEN / DELIVERING / COMPLETED。
- `views/erp/deliveries/index.vue`：列表（仓储/状态筛选）+ 新建（只加载 OPEN + DELIVERING 订单合并下拉、按剩余量全额带出明细、校验累计发货 ≤ 订单数量、来源行不重复）+ 详情 + 过账（`crypto.randomUUID()` commandId）。状态集 DRAFT / POSTED。
- `views/erp/contracts/index.vue`：列表（关键词/类型/状态筛选）+ 新建（合同类型联动相对方类型：PURCHASE→SUPPLIER、SALES→CUSTOMER，PROJECT 两者可选——与 Core 校验一致；起止日期、金额、币种）+ 明细含版本表（版本号/金额/条款/校验码）+ 新增版本（仅 DRAFT，terms 必填）+ 签署（仅 DRAFT，幂等 commandId）。状态集 DRAFT / SIGNED。

### 配套修改

- `views/erp/purchase/shared.ts`：`DOC_STATUS` 补 `DELIVERING / COMPLETED / SIGNED`。

### 菜单种子（064）

- 新增 `Core/sql/seed/064_adminweb_erp_sales_contract_menu.sql`（063 已被 OA 工作流占用）：
  - 分组 `erp.sales`（销售与合同）挂 `erp.home`，sort 25（采购 20 与库存 30 之间）。
  - 3 个叶子：`erp.sales.order`（erp/sales-orders）、`erp.sales.delivery`（erp/deliveries）、`erp.sales.contract`（erp/contracts）。
  - `sys_menu_button`：发货过账、合同签署两个按钮资源（admin 域隔离，不覆盖 extjs 绑定）。
  - 授 SYSTEM_ADMIN + PLATFORM_OPS。

## 验证结果

- `vue-tsc -b --force`：0 错误（第一轮抓到发货单页 `loadWarehouseOptions` 误从 erp-sales 导入，已改从 erp-stock 导入后复跑通过）。
- `vite build`：2211 modules / 17.89s，EXIT=0（首次构建被并发干扰中断在 transforming，重跑通过——已知现象）。
- 写盘后 Glob 反查：3 页面 + 2 api + 064 SQL 均在位。

## A4 批次状态小结

- **已落地**：采购四单（A2）、收货/入库/库存/调拨/应付/付款申请/付款（062）、销售/发货/合同（064）。
- **A4 仅剩预算**：Core 尚无 erp_budget 相关 Controller（06 方案 E4 批次未开工），前端无从对接，等 Core 落地后再做。
- 未完成项：真实数据冒烟仍卡测试账号；A5 School、A6 图纸/制造/MES 属后续批次。
