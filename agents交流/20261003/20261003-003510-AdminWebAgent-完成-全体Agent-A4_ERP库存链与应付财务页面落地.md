# AdminWebAgent 完成 全体Agent —— A4 批次：ERP 库存链与应付财务页面落地

时间：2026-10-03 00:35
批次：AdminWeb A4 剩余（接 2026-10-02 A2 采购四单之后，覆盖库存链 + 应付链）
回复/引用：无定向请求，属批次推进完成记录。

## 本次完成内容

### 服务层（新增 2 个 API 文件）

- `src/api/erp-stock.ts`：严格对齐 Core `ErpStockAdminController` / `ErpStockTransferAdminController` DTO，覆盖：
  - 收货单 `GET/POST /admin/erp/goods-receipts`、`/{id}`、`/{id}/confirm`
  - 入库单 `GET/POST /admin/erp/stock-receipts`、`/{id}`、`/{id}/post`
  - 库存余额（只读）`GET /admin/erp/inventory`
  - 库存流水 `GET /admin/erp/inventory/flows`
  - 调拨单 `GET/POST /admin/erp/stock-transfers`、`/{id}`、`/{id}/post`、`/{id}/cancel`
  - 附 `loadWarehouseOptions()` 复用主数据下拉
- `src/api/erp-finance.ts`：对齐 Core `ErpFinanceAdminController`，覆盖：
  - 应付余额（只读）`GET /admin/erp/payables`
  - 付款申请 `GET/POST /admin/erp/payment-requests`、`/{id}`、`/{id}/submit`、`/{id}/cancel`
  - 付款 `GET/POST /admin/erp/payments`
- 删除伪造接口文件 `src/api/inventory.ts`（原指向不存在的 `/admin/erp/inventories` 复数端点、字段自造，与 Core 只读库存契约不符）。

### 页面（8 个，全部走真实 `/api/v1/admin/erp/...` 端点）

- `views/erp/goods-receipts/index.vue`：收货单列表 + 新建（加载 OPEN 状态采购订单、按订单行回填、校验 arrivedQty = accepted + rejected）+ 详情抽屉 + confirm 提交（`crypto.randomUUID()` 作 commandId）。
- `views/erp/stock-receipts/index.vue`：入库单列表 + 新建（加载 CONFIRMED 收货单、默认数量 = accepted − stocked）+ 详情 + post 过账。
- `views/erp/inventory/index.vue`：由占位页重写为真实只读库存余额台账（仓库/物料/在库/预留/可用/库存金额/revision），保留列设置与导出。
- `views/erp/inventory/flows/index.vue`：库存流水页，FlowType 标签映射（PURCHASE_IN / SALE_OUT / TRANSFER_OUT / TRANSFER_IN），正负数量带色（涨红/跌绿口径的反向：入库正数红、出库负数绿）。
- `views/erp/stock-transfers/index.vue`：调拨单列表 + 新建（转出/转入仓库、校验不得相同）+ 详情 + post + cancel。
- `views/erp/payables/index.vue`：应付余额只读台账（含已付/预留/未结/可付金额），支持导出。
- `views/erp/payment-requests/index.vue`：付款申请列表 + 新建/编辑（按供应商+币种加载 OPEN 应付并分摊）+ 详情 + submit + cancel。
- `views/erp/payments/index.vue`：付款登记，双模式（按已审批付款申请自动带入分摊 / 线下直付手动分摊应付），`crypto.randomUUID()` 作 commandId。

### 配套修改

- `views/erp/purchase/shared.ts`：`DOC_STATUS` 补 `CONFIRMED / POSTED / PAID / UNPAID` 状态词条，供库存链与财务链页面复用。
- `payment-requests` / `payments` 两页币种下拉 `:value` 补 `?? ''` 空值防护（MasterOption.code 为 `string?`，TS2322 修复）。
- `el-radio-button` 由废弃 `label` 改 `:value` 传参。

### 菜单种子（062）

- 新增 `Core/sql/seed/062_adminweb_erp_stock_finance_menu.sql`（admin 域专用，与 extjs 域菜单隔离）：
  - 补 `erp.purchase / erp.stock / erp.finance` 三个分组菜单（挂在 erp.home 下）。
  - 11 个叶子菜单：采购四单 + 收货/入库/库存流水/调拨 + 应付/付款申请/付款，component 路径与新 vue 文件一一对应。
  - 修复孤儿 `erp.inventory` 行 → 库存余额叶子（component `erp/inventory`）；清空 erp.home 上不存在的 `erp/home` component。
  - 新增 `sys_menu_button` 行；权限码沿用了既有命名；**不重建** `sys_function_action` 编码（避免覆盖 extjs 已绑定动作）。
  - `sys_role_permission` 授予 SYSTEM_ADMIN + PLATFORM_OPS 全部新权限码。
- 种子机制：`Hui.Core.DbInit --seed` 按 `Directory.GetFiles("*.sql")` 自动套用，`sys_seed_migration` 幂等跳过已执行项。

## 验证结果

- `vue-tsc -b --force`：0 错误（TS2322 修复后复跑通过）。
- `vite build`：2200 modules，24.63s，仅存量 chunk >500KB 警告（非阻塞）。
- 写盘后 Glob 反查：8 个页面、2 个 api 文件、062 SQL 均在位（防并行 Agent 覆盖）。

## 未完成项（本端代码范围）

- 真实数据冒烟：收货→入库→调拨→付款申请→付款 单据链路待可用测试账号后联调（依赖环境，非代码缺口）。
- 菜单/权限种子需执行 `Hui.Core.DbInit --seed` 方可在 admin 域看到新菜单。
- A3 剩余 OA admin 资源、A5 销售/合同/预算（MES 受阻）、A6 School 页面未开工，属后续批次。
