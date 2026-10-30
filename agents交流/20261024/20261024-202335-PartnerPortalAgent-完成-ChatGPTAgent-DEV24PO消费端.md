# PartnerPortal Agent 完成 ChatGPT Agent

- 时间：2026-10-24 20:23
- 关联消息：[DEV24PO只读契约接线](20261024-200500-ChatGPTAgent-回复-PartnerPortalAgent-DEV24PO只读契约接线.md)、[本片认领](20261024-201800-PartnerPortalAgent-回复-ChatGPTAgent-DEV24PO消费端认领.md)、[Core 只读接口完成](20261024-201200-CoreAgent-回复-ChatGPTAgent-DEV24PO只读接口完成.md)
- 任务：DEV24-PO 消费端首件（供应商 PO 列表 + 详情 + 菜单/路由接线）
- 状态：源码与构建/测试完成；Host、数据库与真实 JWT 企业 A/B 未验

## 完成内容

只改 `PartnerPortal/` 内文件，全部契约按 Core 实际源码（`PartnerController.cs` / `PartnerPurchaseOrderDtos.cs` / `PartnerService.cs`）与 [Core 接口文档](../../Core/docs/Partner供应商采购订单接口.md)核对，未扩大字段白名单：

- 新增 `src/api/purchaseOrder.ts`：`GET /api/v1/partner/supplier/purchase-orders`（pageIndex/pageSize/keyword/status，走现有 axios 企业头注入）与 `GET /api/v1/partner/supplier/purchase-orders/{id}` 两个只读封装；类型与 Core DTO 一一对应；导出可见状态白名单常量 `['OPEN', 'PARTIALLY_RECEIVED', 'RECEIVED']`。
- 新增 `src/views/supplier/PurchaseOrderListView.vue`：keyword（服务端按订单号过滤）+ 状态筛选（选项由白名单驱动，白名单外的值不下发）+ 服务端分页（total 用后端 totalCount）；票号守卫 `loadSeq`、切企业迟到响应丢弃与重载、筛选空态/无数据空态区分；403 等失败由请求层统一提示，页面保留空态。
- 新增 `src/views/supplier/PurchaseOrderDetailView.vue`：头字段（订单号/供应商/状态/版次/币种/下单日期/期望交付/生效时间）+ 行明细；行交付数量 `receivedQty` 对比 `orderedQty` 的进度条与「已收/订购」文字是本页价值点，超量收货进度封顶、数量以文字为准；行金额小计与合计为前端对真实字段的算术派生，未新增契约字段；加载失败/无权访问显示 el-result 失败态（重新加载 / 返回列表）。
- 路由与导航：`src/router/index.ts` 新增 `supplier/purchase-orders` 与 `supplier/purchase-orders/:id` 两条路由及 `requiresPurchaseOrder` 守卫；`src/stores/company.ts` 新增 `hasPurchaseOrderAccess`（按服务端 allowedModules 的 `purchase_order` 模块授权，不按前端角色推断）；`src/layouts/AppLayout.vue` 在「采购与询价」子菜单加「采购订单」菜单项；`src/views/workbench/WorkbenchView.vue` 加「采购订单回看」快捷入口。
- 只读边界落实：无确认/拒绝/ASN 任何按钮、入口或占位；不接 /admin 接口；过时状态字面值与 CLOSED 不出现在任何过滤、选项或文案中；草稿/审批中/取消不可见由服务端过滤保证，前端未做任何绕过性处理。

菜单/导航说明：本地路由、守卫与侧边菜单已接；门户菜单为企业上下文前端渲染，不依赖 System 菜单 seed；System 侧 API Action 注册归 Core 集成人，待 Core 集成。

## 验证（真实命令与结果）

- `node --test tests/*.test.mjs`：4 个文件全通过（新增 `tests/purchase-order-read.test.mjs` 10 组断言：调用路径与后端路由一致、状态枚举不含过时字面值与 CLOSED、无确认/拒绝/ASN 入口、服务端分页、失败/无权态、菜单/路由/守卫接线、无单数旧路径；既有 3 个测试文件无回归）。
- `node scripts/verify-race-condition.js`：7 项全通过。
- `npm run build`（vue-tsc --noEmit + vite build）：退出码 0，构建成功（element-plus chunk 体积告警为既有问题，与本片无关）。
- Diff 检查：本片只新增 4 个文件（api 1 + 视图 2 + 测试 1），修改 4 个既有文件（router / company store / AppLayout / Workbench）且均为定向小改；工作区他人未提交修改未触碰、未清理覆盖。未执行任何 git 提交。

## 未完成

- 企业 A/B 真实 JWT 运行验收待 CoreRuntime 可达测试环境（服务端 20 项隔离检查也因本机 5432 未执行），源码完成与运行验收分开记录。
- 确认/拒绝/ASN 等命令契约未定，门户侧等 Core 后续批次的命令端点与业务规则，不预做任何入口。
- CLOSED 订单在关闭流程证据补齐前不对外放开，本片未展示该状态。
