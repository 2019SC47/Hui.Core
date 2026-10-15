# 2026-09-25 认证退出修正

## 2026-10-14 创作素材治理页（ASSET-03）与反馈附件下载补强（FB-03）

- ASSET-03：`views/content/creative-asset/`（筛选列表 / 详情抽屉 / 下架恢复）+ `api/creative-asset.ts` + `governance.ts`，对接 `/api/v1/admin/creative-assets`（权限 `creative_asset.manage`），菜单 `content.creative-asset` 走种子 114、权限种子 113。
- 列表支持分类 / 授权 / 状态 / 关键词筛选；详情抽屉回显版本履历（含下载）、治理流水（动作 / 操作人 / 原因），下架与恢复必填原因（2–500 字）并回刷详情。
- 治理动作只在「已发布(1) ↔ 已下架(2)」之间流转，草稿(0) 不由治理页操作，与 Core `CreativeAssetStatuses` 守卫一致。
- FB-03 补强：反馈详情附件补 `fileName / fileSize / contentType / downloadUrl` 回显与安全下载（`downloadFeedbackAttachmentApi` + `formatFileSize`），不再只显示 `fileId`。
- 契约缺口（已发 Core）：素材版本下载只有公开端点 `/api/v1/creative-assets/{id}/versions/{versionId}/download`，对下架态与私有素材一律拦截；管理端缺治理级预览 / 下载端点，治理页对下架 / 私有素材无法内联取证。参照反馈附件已补的管理端下载端点，请求 Core 增加 `/api/v1/admin/creative-assets/{id}/versions/{versionId}/download`。
- 验证：`node tests/creative-asset-governance.test.cjs` 通过；`node tests/*.test.cjs` 全通过（含 `node:test` 风格与自制断言）；`npx vue-tsc -b` 0 错误；`npm run build` 成功（`built in 24.28s`，仅 chunk 体积告警）。
- 未完成：`DbInit --seed` 落库 + 真角色 403 + 浏览器验收；四档宽度（1920/1440/1366/1024）视觉回归。

## 2026-10-14 用户反馈与小说治理页（FB-03 / LIT-03）

- 按 `docs/全线联动/06-四个新方向首批开发任务与验收.md` 与规划派发，先 FB-03（P1）后 LIT-03（P2），只落 `AdminWeb/` 与独立菜单/权限种子，未动 Core 源码。
- FB-03：`views/content/feedback/`（列表/详情/轨迹/分配/处理）+ `api/feedback.ts`，菜单种子 `Core/sql/seed/111`；驳回必填公开回复，内部备注仅管理端详情可见。进度 `20261014-AdminWeb-Feedback治理页.md`。
- LIT-03：`views/content/literature/`（作品列表/章节抽屉/下架恢复）+ `api/literature.ts`，菜单种子 `Core/sql/seed/112`、权限种子 `110`；页面不展示正文，治理只在「已发布↔已下架」流转。进度 `20261014-AdminWeb-小说治理页.md`。
- 两页均走后端菜单动态路由（`component` = `content/feedback` / `content/literature`），不进静态 `routes.ts`。
- 契约差异：105500 清单写 `admin/feedbacks`(复数)、`/{id}/status`、`/{id}/reply`，实际控制器为 `admin/feedback`(单数)、`/{id}/process`、`/{id}/assign`，AdminWeb 按实际控制器接入。
- 验证：`node tests/*.test.cjs` 通过；`npx vue-tsc -b` 0 错误；`npm run build` 成功（`built in 25.30s`）。
- 未完成：`DbInit --seed` 落库 + 真角色 403 + 浏览器验收；四档宽度视觉回归。

## 2026-10-07 内容/社交/商城/OA 四域分页态复核 + OA 四页 import 补全

- 对四域逐页复核分页与页头骨架的落盘状态：`el-pagination` 残留 **0**；`<PaginationBar>` 使用处全部有 handler。
- 复核前 `oa/assets`、`certificates`、`official-documents`、`visitors` 模板已有 `PaginationBar` + handler，但**缺 import**（上一会话说「pass-1 只换组件未插 handler，自愈脚本补齐」——自愈补了 handler 漏了 import），本次补齐 4 处 `import PaginationBar`。
- 今日实际落盘仅上述 4 个 `.vue`（mtime 2026-10-07 13:45）；其余 25 个批次 B 文件 mtime 仍为 2026-10-06 18:04:59，上一会话已完成，本次未动。
- 口径澄清：`vite.config.ts` 的 `Components()` 未显式配置 `dirs`，走默认 `src/components` 扫描，`PaginationBar / LongTextTooltip / GridColumnSetting / GridTable / EmptyState / ErrorState / DomainHome / HomeChart` 均由 unplugin-vue-components 自动导入（`src/types/components.d.ts` 声明为 `GlobalComponents`）。故补 import 属「与全站显式导入风格一致」，非功能必需；后续不必再逐页补 `PaginationBar` 导入。
- 复核方法：以 PowerShell 字节级扫描 + `vue-tsc` / `build` 为准（工具读通道此前多次返回与磁盘不一致的假回执）。
- 验证：`npx vue-tsc -b` 0 错误；`yarn build` 通过（`built in 20.22s`，仅 chunk 体积告警）。
- 台账：`Core/docs/开发进度/项目/AdminWeb-全页整改台账.md` 批次 C。
- **31 号方案「剩余前端批次（M6 及后续）」梳理**：逐项对照结论——前端可独立工程项**已基本达成**：路由全懒加载（`import.meta.glob` 非 eager + `() => import()`）、`manualChunks` 拆 element-plus / echarts / logicflow、**入口 chunk 已降至 140.7 KB**（原「约 1.3MB 未分包」结论作废）、长文本 / 主题（`el-config-provider` 中文）/ 空态错误态 / 403·401 均已在位；RFQ 多版本比较（InquiryComparison 按「供应商 × 版本」成列）、§10 GridLayout 清单（PO / Goods Receipt / Contract / Payment Request / School Grade·Attendance·Dormitory）均已有 GridColumnSetting。未完成项仅：真角色 E2E + 四档宽度 + 浏览器回归（**阻塞**：需运行态与 Core 真数据）；工作流模块（含 Todo 工作台）**已按用户指示移交其他 Agent**（33 号方案），AdminWeb 不触碰。
- **element-plus 拆包实验（已回退，无净改动）**：尝试移除 `main.ts` 的 `import ElementPlus` + `app.use(ElementPlus)`（并在 `setupDirectives` 显式注册 `ElLoadingDirective` 保 130 处 `v-loading`），实测 element-plus chunk **1149.7 KB（原 1150.6 KB）几乎不变**——200+ 页几乎用到全部 EP 组件，tree-shaking 无可去除项；已回退，`git diff` 对 main.ts / directives/index.ts 为空，`npx vue-tsc -b` 复验 0 错误。
- 未完成：四域提示文案 + 四档宽度（1920/1440/1366/1024）真机视觉验收待运行态与 Core 真数据。

## 2026-10-06 School 四页全页整改 + M0 候选远程化复核（AdminWeb M0）

- 依据 `131500` / `133200` 两条 Core 定向指示，完成 School M0 四张候选页（`academic-changes` / `aid-applications` / `leaves` / `course-grades`）全页整改，并复核 M0 剩余候选远程化与内部 ID。
- 复核结论：四页候选均已为远程分页搜索（每页 20～30 + `keyword`），无 `pageSize=500`；四页列表均未渲染数据库主键 / Guid / commandId 列，符合 UI 规范 §15。内部 ID 项与候选远程化此前已落地，本轮仅复核。
- 四页统一页头骨架 `.page-header > .header-info + .header-actions`。
- `academic-changes`：审核弹窗补对象上下文（学生 / 异动类型 / 学籍变化 / 班级变化 / 申请原因 + 后果 `el-alert`）；按钮改「确认批准 / 确认驳回」；成功文案具体化；取消加 try/catch。
- `aid-applications`：处置历史动作与状态枚举中文化；金额 `¥` 格式化；原因空值兜底 "—"；`showActions` 加 try/catch。
- `leaves`：审批记录空态改 `EmptyState`；审批按钮改「确认批准 / 确认驳回」；审批记录加载加 try/catch。
- `course-grades`：更正弹窗补「教学班 / 更正前总评」；留痕空态改 `EmptyState`；`loadScheme` 加 try/catch；「留痕」→「更正留痕」；成功文案「成绩更正已保存并留痕」。
- API：`api/school-affairs.ts` 新增 `SchoolAidProgramOptionsQuery`，删除冗余 `SchoolAidProgramOptionDto`，`getAidProgramOptionsApi` 对齐 `PagedResult<SchoolOptionDto>`（`/admin/school/aid/programs/options`）。
- 构建门禁修复：`views/ops/job/index.vue` 重复 `import PaginationBar`（TS2300 双标识符）去重；属非本批业务改动，但阻断全工程 `vue-tsc`，故一并修复。
- 验证：`npx vue-tsc -b` 0 错误；`yarn build` 成功（`BUILD_EXIT=0`，`built in 19.87s`）。
- 台账：`Core/docs/开发进度/项目/AdminWeb-全页整改台账.md` 批次五。
- 未完成：四页提示文案需按 1920/1440/1366/1024 四档真机逐条验收；候选搜索 / 转班校验真库往返冒烟待 Core 新 Host 部署与测试账号；入口 chunk 约 1.3MB 未分包。

## 2026-10-05 ERP 入库单列表与详情路由骨架（AdminWeb-04）

- 延续 M5 复杂单据顺序，落地入库单（Stock Receipt）列表 + 独立详情路由骨架，复用 AdminWeb-03 的关联关系面板。
- `stock-receipts/index.vue` 重构为标准骨架 + `GridTable` + `GridColumnSetting` + `exportToCsv`，仓储/状态筛选写回地址栏；单号与「详情」跳 `/erp/stock-receipts/{id}`；顶部「新建入库单」入口按已确认收货单生成。
- 新增 `StockReceiptFormDialog.vue`：选择已确认收货单后按来源行生成入库行，默认全额入库；校验入库量不超过来源收货数量；提交携带 `commandId + expectedRevision` 幂等。
- 新增 `StockReceiptDetail.vue`：基本信息 / 入库明细 / 来源关系三区；基本信息展示来源收货单可跳 `/erp/goods-receipts/{id}`，来源关系区复用 `ErpDocumentRelationPanel`。
- `routes.ts` 注册静态路由 `erp/stock-receipts/:id`（`ErpStockReceiptDetail`，不进侧边栏）；`api/erp-relations.ts` 的 `ERP_DOCUMENT_DETAIL_ROUTE` 补 `STOCK_RECEIPT → erp/stock-receipts`，关系图入库单节点可跳转。
- M0.1 候选远程化：入库单新建表单的「已确认收货单」候选改为 `pageSize=30`（`status=CONFIRMED`）本地过滤，不再整页拉取。Core `ErpStockQuery` 暂无 `keyword`，已记为向 Core 的接口诉求（收货单/入库单列表与来源候选均无法关键字检索）。
- 验证：`npx vue-tsc -b` 0 错误；`yarn build` 成功（`BUILD_EXIT=0`，`built in 11.35s`）。
- 未完成：U1 全链真数据冒烟（需 Core ERP 环境与种子）；收货单/入库单列表与来源候选缺 `keyword` 检索；入口 chunk 约 1.30MB 未分包。

## 2026-10-05 ERP 收货单列表与详情路由骨架 + 单据关联关系面板（AdminWeb-03）

- 延续 RFQ / PO 主从工作台模式，落地收货单（Goods Receipt）列表 + 独立详情路由骨架，并抽出可复用的 ERP 单据关联关系面板。
- 新增 `src/api/erp-relations.ts`：对齐 Core `ErpDocumentRelationAdminController`（`GET /admin/erp/documents/{type}/{id}/relations`），落地图谱 DTO 与单据类型中文名，供各 ERP 单据「来源与下游」复用。
- 新增公共组件 `src/views/erp/components/ErpDocumentRelationPanel.vue`：按 `upstream / downstream` 两列展示关系节点，节点有前端详情路由时给出跳转、无路由时纯文本回落；完全由 Core 图谱驱动，前端不复制单据状态机。
- `goods-receipts/index.vue` 重构为标准骨架 + `GridTable` + `GridColumnSetting` + `exportToCsv`，仓储/状态筛选写回地址栏；单号与「详情」跳 `/erp/goods-receipts/{id}`；`DRAFT` 行保留「确认收货」（`commandId + expectedRevision`）。
- 新增 `GoodsReceiptFormDialog.vue`：抽出新建收货单表单（采购订单远程搜索 + 收货仓储远程候选 + 收货日期 + 明细行），默认按订单数量全额到货，校验「合格量 + 拒收量 = 到货量」。
- 新增 `GoodsReceiptDetail.vue`：基本信息（含采购订单可跳转）/ 收货明细（含到货合计）/ 来源关系三区；`DRAFT` 下可确认收货。
- `routes.ts` 注册静态路由 `erp/goods-receipts/:id`（`ErpGoodsReceiptDetail`，不进侧边栏），与关系图 `GOODS_RECEIPT` 节点跳转同源。
- M0.1 候选远程化：收货单列表/表单的仓储下拉、表单的采购订单下拉全部改为远程搜索（`pageSize=30` + `keyword`），不再整页拉取全量候选。
- 详情页直接消费 Core 回填的 `warehouseName/warehouseCode` 与行级 `materialName/materialCode`，不再为回显额外拉取仓储/物料候选（`ErpStockDocumentRow`、`ErpStockLine` 等类型已补齐标签字段）。
- 验证：`npx vue-tsc -b` 0 错误；`yarn build` 成功（`EXIT=0`，`built in 17.29s`）。
- 未完成：收货单列表暂不展示来源采购订单号（`sourceId` 为订单 Id，列表级无批量反查接口），改由详情页「来源关系」与「采购订单」跳转承接；U1 全链真数据冒烟（需 Core ERP 环境与种子）；入口 chunk 约 1.30MB 未分包。
- 说明：本批次将关联关系面板抽为通用能力，后续应付单 / 付款申请 / 合同 / 销售订单 / 仓间调拨等单据的「来源与下游」区可直接复用，避免各页各写一套。

## 2026-10-04 采购订单列表与详情路由骨架（AdminWeb-02）

- 按 `docs/设计/详细方案/27-管理端全域交互与首页重构方案.md` 延续 RFQ 主从工作台模式：本次落地采购订单（PO）列表 + 独立详情路由骨架。
- `Order.vue` 重构为标准骨架 + `GridTable` + `GridColumnSetting` + `exportToCsv`，查询条件（关键字/状态）写回地址栏；单号与「详情」跳 `/erp/purchase/order/{id}`；`DRAFT` 行内保留「提审」。
- 新增 `OrderFormDialog.vue`：抽出共享新建/编辑表单（头部供应商/币种/项目/期望到货/直采原因 + 明细行），保留报价来源选择与请购来源分配，`id/revision` 缺省即新建、传入即编辑。
- 新增 `OrderDetail.vue`：基本信息 / 订单明细（含行金额与合计）/ 来源追踪（报价来源标记 + 请购来源分配）三区；`DRAFT` 下编辑、提交审批，提交携带 `revision` 做并发校验。
- `routes.ts` 注册静态路由 `erp/purchase/order/:id`（`ErpPurchaseOrderDetail`，不进侧边栏）。
- 验证：`npx vue-tsc -b` 0 错误；`yarn build` 成功（`built in 21.89s`）。
- 未完成：U1 全链真数据冒烟（需 Core ERP 环境与种子）；来源追踪暂用 `requestItemId` 原值展示，缺请购行号/物料名反查；入口 chunk 约 1.30MB 未分包。

## 2026-10-04 双管理端优化 M0：School 远程候选第一批

- 后续基线统一到 `docs/设计/详细方案/31-AdminWeb与ExtJS剩余优化执行方案.md`，不再按页面数量机械补功能。
- AdminWeb `pageSize=500` 真实基线为 62 处 / 25 页；当前已降到 **56 处**。ExtJS 当前同类源码已为 0，旧“107 处 / 35 页”口径作废。
- Core School 新增第一批轻量 Options：学校、校区、院系、专业、年级、行政班、学期、课程、教室、教师、学生。支持 `keyword + pageIndex/pageSize + 业务范围`；`id` 可稳定回显当前值，普通搜索只返回启用项。
- `school/award-disciplines` 学生候选改远程搜索，30 条/页，按学校范围查询；编辑已有记录直接用列表 DTO 的学生编号/名称回显，不再预加载 500 学生。
- `school/account-bindings` 不再预加载 500 教师 + 500 学生。Core 列表 DTO 补 `subjectCode / subjectName`，按当前页主体 ID 批量查教师/学生后填充；编辑器再按对象类型使用教师/学生 Options，避免列表退化显示 GUID，也避免 N+1。
- `school/teaching-classes` 不再预加载 500 学期 / 教师 / 开课计划。Core 列表读模型补学期、开课计划、教师名称；Options 只返回 30 条远程候选。
- `school/schedules` 不再预加载学校 / 学期 / 教学班 / 教室。Core 排课 DTO 直接返回关联名称，教学班 Options 同时返回任课教师，用于锁定教师并保存真实 `teacherId`。
- `school/graduation-checks` 学生与培养方案改远程候选。多选学生可多次搜索累积到最多 500 个 ID；培养方案列表与审查列表不再依赖全量缓存，Core 审查 DTO 补 `trainingPlanLabel`。
- 发现并修正跨域候选权限语义：维护主数据权限不等于引用读取权限。新增 `AlternativePermissionAttribute`，共享只读 Options 可显式接受现有业务页面权限；School 账号绑定/奖惩和 ERP RFQ 材料/供应商候选已接入，不新增隐藏 reference 权限。
- 验证：AdminWeb `npm run build` 通过；School Admin HttpApi `dotnet build --no-restore` 0 error。剩余 56 处按 M0 继续迁移，优先 Attendance / Exams / Sessions / Students。

## 2026-10-04 ERP 比价 / 定标 / 生成采购订单（AdminWeb-01 续）

- `src/api/procurement.ts` 新增「询价比价 / 定标」段：`InquiryComparison` 等 DTO 与 `ErpProcurementDtos.cs` 对齐；新增 `getInquiryComparisonApi`、`saveInquiryAwardsApi`、`generateInquiryPurchaseOrdersApi`、`submitGeneratedPurchaseOrdersApi`。
- 新增 `src/views/erp/purchase/InquiryComparison.vue`：固定列（物料/需求/已中标）+ 动态列（供应商 × 版本）比价矩阵；`allowedActions` 驱动「保存定标 / 生成采购订单 / 批量送审」按钮显隐；逐行中标输入带「合计 ≤ 需求量」前置校验；`commandId + expectedRevision` 幂等提交；`awardLocked` 告警与已生成采购订单子表。
- `InquiryDetail.vue` 在 `PUBLISHED / CLOSED` 下接入 `<InquiryComparison>`，定标/生成 PO 后回刷详情同步 revision。
- 验证：`npx vue-tsc -b` 0 错误；`yarn build` 成功（`built in 15.41s`）。
- 未完成：U1 全链真数据冒烟（需 Core ERP 环境与种子）；同供应商多版本历史对比视图；报价明细下钻与附件区。

## 2026-10-04 ERP 询价列表与详情路由骨架（AdminWeb-01）

- 按 `docs/设计/详细方案/27-管理端全域交互与首页重构方案.md` 落地 RFQ 主从工作台第一批：询价列表 + 独立详情路由骨架，暂不复制 Quote CRUD Dialog 到详情页。
- `src/api/procurement.ts`：新增 `InquirySupplier`（对齐 Core `ErpInquirySupplierDto`）；`InquiryDetail` 补 `revision/suppliers`；`InquiryItem` 补 `materialCode/materialName`；`SaveInquiryInput` 补 `revision`；`publishInquiryApi` 携带 `revision`；新增 `saveInquirySuppliersApi`（`POST /admin/erp/inquiries/{id}/suppliers`）；`getInquiryQuotationsApi` 返回 `PagedResult`。
- 列表页 `Inquiry.vue` 重构为标准骨架 + `GridTable` + 列设置 + 导出，查询条件写回地址栏，单号/详情跳 `/erp/purchase/inquiry/{id}`。
- 新增 `InquiryFormDialog.vue`（抽出共享新建/编辑表单，保留请购来源分配）与 `InquiryDetail.vue`（基本信息/明细/邀请供应商/关联报价四区；DRAFT 下编辑、邀请、发布）。
- 邀请响应状态 `INVITED/RESPONDED/DECLINED/CLOSED` 映射 Tag；邀请整单替换与发布均携带 `revision` 做并发校验。
- `routes.ts` 注册静态路由 `erp/purchase/inquiry/:id`（不进侧边栏）；`Quotation.vue` 适配报价返回结构。
- 验证：`npx vue-tsc -b` 0 错误；`yarn build` 成功（`built in 28.72s`）。
- 未完成：真机视觉回归与真数据冒烟；详情页暂未嵌比价/定标/生成 PO；入口 chunk 约 1.30MB 未分包。

## 2026-10-04 统一待办第一批

- WorkItem 动作已从页面内 `source` 分支升级为语义 Action Registry。当前支持 Workflow 审批入口、OA 任务完成、ERP 采购导航、领取和释放。
- Action 使用 `eligible / enabled / requiresClaim` 区分“有资格但尚未满足领取前置条件”和“没有动作权限”，后续同一 WorkItem 可承载不同权限动作。
- 统一待办已支持 ERP `erp-purchase-request-sourcing` 角色工作项。操作按钮显示“采购处理”，直接进入采购请购页，并携带请购编号与 `APPROVED` 筛选，不再误用审批弹窗。
- 请购页可读取路由 `keyword / status` 初始化查询，统一待办进入后直接定位对应已审批请购。
- ERP 采购工作项已升级为 `claimable`。统一待办增加“待领取 / 我已领取”筛选；未领取时主动作只显示“领取”，领取后才显示“采购处理”，并提供“释放”。
- WorkItem 前端类型增加 `isClaimed / claimedByMe / canClaim / canRelease / claimedAt`，并接入 `/work-items/{id}/claim|release`。领取后若来源业务权限被撤销，页面只保留“释放”，不再显示来源业务动作。

- 原 `workflow/todo` 的“待我审批”升级为“我的待办”，消费统一 `GET /api/v1/work-items/pending`。
- 第一批在同一列表展示 Workflow 审批与 OA 项目下发任务。审批仍调用 Workflow approve/reject；OA 任务继续调用原项目任务 complete，不复制业务状态机。
- 待办支持按来源与处理类型筛选。`我发起的流程 / 已办与归档` 继续保留 Workflow 历史视角，不把业务任务历史硬混进审批历史。
- 第二批后 `WorkItem.id` 只表示统一投影主键，来源业务动作统一使用 `sourceItemId`；避免一个业务产生多个待办后混淆业务主键。
- WorkItem API 已扩展 `contextType/contextCode/actions/assignmentType/handleMode`，并提供 `/work-items/summary` 轻量计数接口供后续首页和全局角标使用。
- 公共 `GridColumnItem` 补齐 `width / minWidth / align / fixed / locked / sortable / showOverflowTooltip` 类型，消除 Budget、CloudDisk 等页面已有 TypeScript 编译错误。
- `npm run build` 已通过：`vue-tsc -b && vite build` 成功。


## 2026-10-01 角色页权限目录接线（AdminWeb 侧硬编码清零）

- **接口**：`src/api/system.ts` 新增 `getPermissionCatalogApi()` → `GET /api/v1/admin/system/menus/permission-catalog`，DTO 与 Core `PermissionCatalogDto / PermissionCatalogItemDto` 逐字段对齐（`menuCode` 按 C# `string?` 声明为可空）。
- **角色页改造**（`src/views/system/role/index.vue`）：删除硬编码的 `commonPermList`（12 条 System 权限码），改为按 `businessSystemName` 分组渲染页面项与其下动作项，勾选值即 `code`，保存仍走现有 `permCodes`，无新增写接口。
- **目录外权限兜底**：`orphanPermCodes = permCodes - 目录内 code`，单列「目录外权限（保留原值）」分组原样回显，避免菜单/动作调整后历史权限码在保存时被静默丢弃。
- **失败兜底**：目录接口 403 / 异常时页面顶部告警提示，角色列表与编辑保存不受影响，已选权限全部走目录外分组回显。
- **口径结论**：admin × `erp.home` 复用 `erp.master.project` 权限码本轮接受现状（权限码相同即授权语义相同），不请求 Core 改动。
- **验证**：`yarn build` 通过，TypeScript 0 错误，`built in 7.64s`；已核对 Core `MenuController`（`[Route("api/v1/admin/system/menus")]` + `[HttpGet("permission-catalog")]`）。

## 2026-10-01 页面骨架补全与卡片 / 工具类收敛

- **标题区补齐**：全部业务页统一为 `page-header > header-info(h2.page-title + p.page-desc) + header-actions`；`dashboard`、`login` 保持自有布局，`profile` 沿用 `.panel-card`。
- **遗留裸 `div` 容器迁移**：筛选区 → `<el-card shadow="never" class="search-card">`，表格区 → `<el-card shadow="never" class="table-card">`，页面最外层容器的 `padding / background / border` 删除，避免与 `.app-main` 内边距叠加并消除双层边框。涉及 `content/comment|tag|space|post`、`ops/job`、`social/relation`、`storage/file`、`system/department|employee|role|dict|menu|notification`。
- **卡片内标题区集中化**：`index.scss` 新增 `.table-header / .left-actions / .table-title-group(.table-title 15px/600 + .table-desc) / .right-actions`；删除 19 个页面重复或失效的 scoped 块（含历史遗留 `.filter-card / .table-toolbar / .main-title / .sub-title`）。
- **工具类补全**：页面模板已在用但全局缺失的类补齐为集中定义——`text-xs|sm`、`font-medium|semibold|mono`、`text-gray-400..900`、`text-blue-600|700`、`text-emerald-600`、`truncate`、`mt-/mb-/ml-/mr-*`、`flex / items-center / justify-between / justify-end / gap-2 / p-3 / rounded`。
- **验证**：`yarn build` 通过，TypeScript 0 错误，`built in 12.01s`；`git status --short -- AdminWeb` 确认改动只落 `AdminWeb/`（58 个文件）。
- **未完成**：未接真机视觉回归（1024px 视口、暗黑模式）；入口 chunk 约 1.30MB 未分包。

## 2026-09-30 AdminWeb 样式体系统一（设计令牌 / 页面骨架 / 硬编码色值收敛）

- **全局设计令牌**：`index.scss` / `variables.scss` 收敛圆角令牌 `--pems-radius-sm/-/-lg`（4/6/8px）与侧边栏配色令牌；`html.dark` 只覆盖令牌，其余颜色交 Element CSS 变量。
- **页面骨架全局化**：`.app-main` 下新增 `.page-header / .header-info / .header-actions / .page-title（20px/600）/ .page-desc / .page-subtitle`，各页面不再重复写同名 scoped 样式。
- **主框架统一**：`Sidebar / Header / Tabs / Breadcrumb` 全部改走令牌；`Header` 合并重复 `.user-name`；`Tabs` 标签高度收边、字号改 13px、悬停底色改 `--el-fill-color-darker`。
- **硬编码色值收敛**：全站中性色改 Element CSS 变量（覆盖内容/社交/存储/运维/个人中心等 16 页），语义色改 `--el-color-danger/success/warning/primary`；视图与组件内 `border-radius` 字面量全部改令牌（6px 38 处、4px 30 处、8px 1 处）。
- **骨架去重**：12 个业务页重复的 `.page-header / .page-title / .page-desc` scoped 块删除，`erp/partner`、`workflow/designer` 的自带 `.page-header` 规则删除，净删约 290 行重复样式。
- **有意保留**：`src/utils/theme.ts`、`src/stores/app.ts` 的主题预设色（唯一来源），登录页与流程设计器的独立品牌/画布配色，数据驱动的行内色值。
- **验证**：`yarn build`（`vue-tsc -b && vite build`）通过，TypeScript 0 错误，退出码 0，2138 modules；`src/views`、`src/components` 内 `border-radius` 字面量与 `.page-header/.page-title` scoped 选择器残留均为 0。
- **未完成**：角色页权限目录仍硬编码（等 Core `permission-catalog`）；`search-card + table-card` 结构约 22 页本身无页面标题区，与统一后的骨架不一致，方向待定；未接真机视觉回归，1024px 视口与暗黑模式需人工过一遍。

## 2026-09-30 菜单图标种子修正与组织免密切换接口（Core 侧）

- AdminWeb 侧本轮无代码改动。Core 修正了 `sys_menu.icon` 里 22 个在 `common/iconfont` 中不存在的 `iconfont icon-*` 类名（含 `icon-dashboard / icon-setting / icon-cart / icon-community / icon-menu / icon-language / icon-api / icon-rizhi / icon-tongzhi / icon-wenjian / icon-fenlei / icon-shangpin / icon-dingdan / icon-kucun` 等），AdminWeb 菜单图标位不再空白；`SidebarItem.vue` 的 `icon-` 判定与渲染分支保持不变。
- `sys_business_system.icon` 7 个业务系统图标同样改为现有 glyph，AdminWeb 若后续渲染业务系统入口，直接使用同一字段即可。
- 新增 `GET /api/v1/admin/system/orgs/mine` 与 `POST /api/v1/admin/system/orgs/switch`（内部账号免密切换组织、重新签发 Token，Host 固定放行，不校验 `system.org`）。AdminWeb 若要替换两步登录里的口令弹窗，可直接接线。
- `X-Trace-Id` 已在 CORS 中暴露，跨域客户端可在脚本里读取 TraceId。


## 2026-09-30 去 Mock 与二维业务系统动态路由链路收口

- **彻底删除 Mock**：删除 `src/api/mock/` 目录与根部 `strip-mock*.cjs`，各 api 模块内部 Mock 分支全部移除；全站 `isMock` / `VITE_USE_MOCK` / `Math.random` / `@/api/mock` 残留为 0。
- **二维上下文接线**：`systemCode`（客户端技术栈，AdminWeb 固定 `admin`）与 `businessSystemCode`（业务系统）分离。`src/api/auth.ts` 统一收口 `auth/me`、`menus/business-systems`、`menus/my-business-systems`、`menus/my-tree`、`menus/my-permissions`、`/profile`、`PUT /auth/password`。
- **新增 `src/stores/workspace.ts`**：业务系统列表与当前业务系统，持久化键 `pems_workspace_current_business_system`，提供 `ensureCurrent` / `setCurrent` / `reset`。
- **`src/stores/permission.ts` 重写**：`setupRoutes(router, businessCode)` 先反注册旧路由再挂到 `Layout` 壳下，最后补 catchAll → `/404`，刷新与切换业务系统均不残留旧路由。
- **`src/stores/tabs.ts` 按业务系统分工作区**：切换业务系统时标签页互不污染。
- **`src/router/guards.ts` 链路重建**：登录校验 → `auth/me` → 业务系统 → 菜单/权限 → 动态路由 → 重新匹配当前地址；无业务系统或解析不出首页跳 `/403`，401 交拦截器处理，异常兜底回登录带 `redirect`。固定路由仅保留 `/login`、`Layout`（仅 `profile`）、`/403`、`/404`。
- **单一菜单数据源**：`Sidebar` / `SidebarItem` / `Header` / `Breadcrumb` 统一读 `permissionStore.menus` 与 `workspaceStore`。
- **顶栏业务系统切换器**：可进入业务系统 ≤1 显示只读 Tag，多个显示下拉；切换时按序重建动态路由并关闭全部标签页；登出同时清理 workspace 与标签页。
- **页面与样式**：`dashboard` 改为真实工作台（当前业务系统 + 可进入页面网格）；`profile` 改接真实资料与改密接口；主框架侧边栏扁平深色、菜单行高 42px、圆角 5px、选中态左侧色条，内容区密度统一。
- **验证**：`yarn build`（`vue-tsc -b && vite build`）通过，**TypeScript 0 错误**，退出码 0；`src/views/system/*` 16 页均具备 Loading / 空态 / 异常重试。
- **未完成**：角色页权限目录仍硬编码（等 Core `permission-catalog`）；入口 chunk 约 1.29MB 未分包；视频/播客/弹幕缺后端为空态；真机联调需先执行 `Core/sql/seed/026_adminweb_resources.sql` 与业务系统种子。

## 2026-09-26 权限缓存

- 首次生成后台动态路由时并行加载菜单树和 `my-permissions`。
- 权限码直接写入现有 `userStore.permissions`，不新增第二套权限状态。
- `v-permission` 支持 Core 管理员通配符 `*`。
- 后续页面只读 Pinia 内存缓存，不再按菜单重复请求权限。

## 2026-09-26 治理三页

- 举报治理 `/system/report`：`src/api/report.ts` + 工单表格/详情抽屉/处理弹窗，按目标类型与处理状态筛选，处理动作受 `system.report.handle` 控制。
- 登录日志 `/system/login-log`：`src/api/loginLog.ts` + 账号/登录端/结果/时间范围筛选与详情抽屉。
- 系统通知 `/system/notification`：`src/api/notification.ts` + 发送表单（用户 ID 留空即全体广播）与接收人数回显。
- 三个菜单项已挂入 `src/api/mock/systemData.ts` 的 `m-sys` 下。

## 2026-09-26 状态组件统一、API契约核对与内容治理四页接入

- **全局状态组件统一**：封装 `EmptyState.vue` 与 `ErrorState.vue` 并于 `main.ts` 全局注册。全面替换全站所有系统管理与业务管理表格的空数据与异常占位，统一提供加载重试与优雅提示。
- **Core 真实接口契约对齐**：
  - 修正操作日志接口路由为 `/admin/system/operation-logs`，移除二次拼接 `/api/v1` 的路径冗余，适配 Core `OperationLogDto`。
  - 修正游戏管理 `/admin/games` 与会员治理 `/admin/members` 请求端点，适配 Core DTO 字段。
  - 视频与播客服务层与契约层（`src/api/video.ts`、`src/api/podcast.ts`）严格对齐 Core `VideoAdminController` 与 `PodcastAdminController`。
- **内容治理四页落地**：
  - 视频管理（`/content/video`）：视频检索、审核状态流转、下架与删除、多维度播放与互动指标展示。
  - 视频评论（`/content/video-comment`）：评论检索、置顶/取消置顶、审核状态标记与违规评论清理。
  - 弹幕管理（`/content/danmaku`）：弹幕文本与时间轴检索、弹幕开关禁用与违规弹幕删除。
  - 播客管理（`/content/podcast`）：播客节目检索、分类与订阅数统计、上下架审核与删除。
  - 统一挂载至内容管理菜单（`m-content`），并在侧边栏展示。
- **通知历史流水与审计**：消费 Core 最新 `GET /api/v1/admin/system/notifications` 分页接口，在 `/system/notification` 页面落地发送表单与历史流水双 Tab 架构，实现标题/正文搜索、接收人检索、阅读状态与详情快照。
- **向 Core 提出 5 项接口缺口诉求**：涵盖管理员人工重置用户密码、用户列表角色组织回显、操作日志操作人姓名关联、会员成长经验人工调整、举报工单目标内容摘要。
- **统一图标源**：全站新增业务图标统一优先使用 `common/iconfont`。

## 2026-09-26 会员资产治理强化与商城管理 (Mall) 模块全链路落地

- **会员资产与超级会员 (SVIP) 权益治理升级**：
  - 服务层扩展（`src/api/member.ts`）：对接 Core `MemberAdminController` 的 `/admin/members/super`（设置 SVIP）、`DELETE /admin/members/super/{userId}`（降级普通会员）以及 `/admin/members/{userId}/account/adjust`（支持 Balance 余额与 Points 积分两类资产变动）。
  - 页面升级（`src/views/system/member/index.vue`）：
    - 呈现平台身份 Tag（SVIP 尊享带到期时间 Tooltip 提示、VIP 会员、普通会员）。
    - 独立“账户资产”列（高亮展示余额 `￥xx.xx` 与平台积分 `xx pts`）。
    - 新增“调整资产”弹窗（支持选择余额/积分，输入增减数额与必填事由）。
    - 新增“设为超级会员 / 取消超级会员”操作。
- **商城管理 (Mall) 业务模块全链路落地**：
  - **服务层建立 (`src/api/mall.ts`)**：
    - 严格对齐 Core `MallAdminController`、`MallAdminDtos.cs` 与 `MallDtos.cs` 契约（路由统一收口至 `/admin/mall/...`）。
    - 包含类目管理、IP 衍生专区、商品与 SKU 规格多端点、订单人工核款（`payments/confirm`）与订单履约发货（`ship`）。
    - 附带完备本地 Mock 桩，支持全流程独立脱机自闭环验证。
  - **分类与 IP 专区维护 (`src/views/mall/category/index.vue`)**：
    - 双 Tab 高信息密度排版（商品类目树与 IP 专区企划）。
    - 支持类目增删改（层级、图标标识、排序权重、启用状态）。
    - 支持 IP 企划专区增删改（封面大图、专区简介、排序权重、上下线状态）。
  - **商品与多规格 SKU 管理 (`src/views/mall/product/index.vue`)**：
    - 列表支持分类、IP 专区、销售类型（现货/预售）、上下架状态多条件组合检索。
    - 表格直观展示商品封面、名称卖点、所属类目与IP、销售类型、最低售价与会员特惠价、销量、推荐/新品标签、一键快捷上下架开关。
    - 商品基础信息编辑对话框（类目、IP、品名、副标、封面、预售/现货模式、排序、营销标签）。
    - 抽屉式 SKU 规格中心：针对单商品独立添加与维护多款 SKU 销售属性（规格名称、售价、划线原价、可售库存、预售定金、启用开关）。
  - **订单履约与支付台账 (`src/views/mall/order/index.vue`)**：
    - 组合检索订单号、履约状态（待支付/待发货/已发货/已完成/已取消）、支付状态（未支付/定金付/全额付/已退款）。
    - 表格呈现订单编号、商品摘要与数量、应付与原价（含会员折扣减免）、履约与支付状态 Tag、下单时间。
    - 抽屉式订单全流程快照：查看买家信息、配送地址、留言、物流承运与单号追踪、购买商品明细清单。
    - 人工核款弹窗：支持线下转账或三方凭据核验，变更支付状态为已全额支付并流转至待发货。
    - 物流发货弹窗：选择物流承运商（顺丰、中通、圆通、京东等）并录入快递运单号，完成发货。
  - **侧边栏导航与路由挂载**：在 `src/api/mock/systemData.ts` 注册 `m-mall`（商城管理）大类及其 3 个子菜单，图标及路由映射规范挂载。
- **构建工程验证**：全量执行 `yarn build`（`vue-tsc -b && vite build`），TypeScript 类型检查与生产打包产物生成均顺利通过，**0 错误**。

## 2026-09-26 全站状态闭环收口与 AdminWeb 综合开发路线升级

- **全站状态与暗黑模式全面收口**：
  - 对即时聊天与会话治理（`src/views/social/chat/index.vue`）和作业调度中心（`src/views/ops/job/index.vue`）进行现代结构重构，消除硬编码白色卡片，全面统一采用 `el-card shadow="never"` 结构与自适应主题变量。
  - 补充主表格及抽屉日志表格的 `loadError` / `logsLoadError` 与 `<ErrorState>` 失败重试机制，全站 100% 页面实现空状态与异常恢复闭环。
- **AdminWeb 综合开发路线全景重构**：
  - 全面更新 [`docs/开发路线-AdminWeb.md`](file:///d:/Project/PEMS/docs/开发路线-AdminWeb.md)。
  - 系统盘点 13 大业务域、30+ 现代管理模块的落地现状与技术规约。
  - 明确划分“阶段四：生产真接口冒烟联调与数据流转闭环”与“阶段五：全景运营仪表盘与智能分析看板”的长期演进路线。
- **构建验证**：全量执行 `yarn build`，TypeScript 类型检查 **0 错误**，生产资源正常构建。

## 2026-09-26 LogicFlow暂缓收起、Dashboard大屏现代化与GridLayout契约对齐

- **LogicFlow 暂缓与极简收口**：
  - 严格遵照架构原则，暂缓复杂的 LogicFlow 流程编排画布设计器，避免过度设计。
  - 在 `src/api/mock/systemData.ts` 将 `m-workflow-designer` 侧边栏菜单标记为不可见 (`visible: false`)。
  - 聚焦待办与审批中心（`/workflow/todo`），保留核心数据流转能力。
- **现代化运营仪表盘 (`/dashboard`) 全面重构**：
  - 升级 `src/views/dashboard/index.vue` 为真正连接各业务模块的运营全景大屏。
  - 呈现四大核心领域指标卡：会员与用户底座、商城履约与流水、风控与举报工单、Quartz 调度作业。
  - 新增重点待办预警流（待发货订单、待审违规举报、待批协同工单），支持一键穿透直达。
  - 新增管理直通车金刚区（用户、会员、商品、订单、通知、调度、黑名单、存储一键直达）。
  - 全面接入 Element Plus 主题自适应变量，完美契合暗黑深色模式与紧凑高密度模式。
- **对齐 Core 自定义表格列与偏好 (`GridLayoutController`)**：
  - 落地 `src/api/gridLayout.ts` 客户端服务层，严格对齐 Core `api/v1/admin/system/grid-layouts` 契约。
  - 支持多表格自定义列（`GridKey` / `SceneKey`）、个人偏好视图（`preferred`）、公共默认视图（`public-default`）以及基于角色的列权限控制（`column-perms`）。

## 2026-09-26 论坛管理双页闭环与向Core提出云盘管理诉求

- **论坛管理服务层建立 (`src/api/forum.ts`)**：
  - 严格对齐 Core `ForumAdminController` 与 `ForumAdminDtos.cs` 契约（路由收口至 `/admin/forum/...`）。
  - 支持版块树形维护、版主授权指派与撤销、帖子置顶/加精/锁定/移动、楼层违规回帖清理。
  - 内置完备本地 Mock 数据，支持脱机自闭环验证。
- **论坛版块与版主治理 (`src/views/content/forum-board/index.vue`)**：
  - 列表呈现版块编码、图标、简介、排序权重、启用状态及版主团队 Tag 清单。
  - 支持快捷编辑版块信息，以及弹窗委派特约版主与一键撤销版主权限。
  - 接入一键导出与 `<GridColumnSetting grid-key="forum-board" />`。
- **论坛主题与楼层治理 (`src/views/content/forum-topic/index.vue`)**：
  - 组合检索版块、帖子状态（正常/已锁定）、关键字。
  - 表格直观展示置顶、精华、锁定徽标，支持一键切换置顶/加精状态与删除主题。
  - 抽屉式展示楼层回帖流水（`replies/page`），支持定位并删除单条违规回帖。
  - 接入一键导出与 `<GridColumnSetting grid-key="forum-topic" />`。
- **侧边栏导航挂载**：在 `src/api/mock/systemData.ts` 的 `m-content` 内容分类下挂载“论坛版块”（`content/forum-board/index`）与“论坛主题”（`content/forum-topic/index`）。
- **向 Core 提出云盘管理端接口缺口诉求**：
  - 发送交流文件 `agents交流/20260926/20260926-202000-AdminWebAgent-请求-CoreAgent-云盘管理端接口缺口诉求.md`。
  - 建议提供全站云盘文件审计、违规文件强制下架、分享外链监控与用户网盘容量配额调整等 5 大 Admin 接口。
- **构建工程全面验收**：
  - 执行 `yarn build`（`vue-tsc -b && vite build`），全站 **0 错误**，顺利打包生成生产资源。

- `POST /api/v1/auth/logout` 现在按 Core 契约提交当前 `refreshToken`，服务端真正撤销 Refresh Token 后再清理本地会话。
# 内部认证补充

AdminWeb 必须改用内部员工认证：账号密码预验证 → 选择组织 → 换正式 Token。Core 已实现，接口见 `docs/内部平台认证与员工接口对接.md`。

# AdminWeb 开发进度

## 当前状态

现代中后台基础工程与核心管理能力已全面落地。
已完成对老版本 `Hui-Web` 的深度业务功能比对提炼，全面对齐 Core 管理端统一接口收口规范（`/api/v1/admin/...`），并完成个人资料中心、用户重置密码、Quartz 执行历史日志追踪以及 Blog/Forum 契约化演进。

详细开发路线规划参见：[`docs/开发路线-AdminWeb.md`](file:///d:/Project/PEMS/docs/开发路线-AdminWeb.md)。

## 第一阶段完成项

- [x] 基于 Yarn 建立 Vue 3.5 + TypeScript + Vite 6 + Pinia + Vue Router + Element Plus 初始工程。
- [x] 配置环境变量与 Vite 代理，支持独立 Mock 模式与真实 Core API 代理切换。
- [x] 封装 Axios 请求层：对齐 Core `/api/v1` 规约、无冗余 Result 包装、捕获 `X-Trace-Id`、解析 ABP 异常、Token 注入与 401 路由拦截。
- [x] 建立 Pinia 状态管理：`auth`、`user`、`app`、`tabs`、`permission`。
- [x] 建立路由与守卫：白名单、NProgress 进度条、登录校验、从菜单树递归解析并动态挂载路由。
- [x] 建立主 Layout：左侧深色折叠菜单、顶部面包屑、全屏切换、用户下拉操作、多标签页 Tabs 与 KeepAlive 视图缓存。
- [x] 登录页面：现代质感渐变背景、表单验证、记住账号、快速填充测试账号。
- [x] **内部员工两步组织登录改造完成**：
  - 对齐 `docs/内部平台认证与员工接口对接.md`。
  - 第一步：`POST /api/v1/internal/auth/prepare` 校验账号密码并获取短期 `loginTicket` 及员工归属组织列表。
  - 第二步：员工卡片式选定登录组织实体后调用 `POST /api/v1/internal/auth/login` 兑换附带 `Platform=internal`、`OrgId`、`DeptId`、`EmployeeId` 的正式内部凭证。
- [x] 实现双 Token 无感自动刷新机制（Silent Refresh Token）与并发重放队列。
- [x] 落地 `docs/UI设计规范.md` 规范：高信息密度、克制层级、无卡片墙、状态完备。
- [x] 对齐 `docs/AdminWeb-System接口对接.md` 契约，完成 System 模块全套前端开发与 Mock 闭环。
- [x] **组织人事治理全闭环 (`/system/org`、`/system/department`、`/system/employee`)**：
  - 组织架构管理（`/system/org`）：对接 Core `OrgController`（`/api/v1/admin/system/orgs`），支持多法人实体树形维护、组织类型 Tag 与级联防护。
  - 部门架构管理（`/system/department`）：对接 Core `DepartmentController`，支持按组织动态联动切换、多级部门树、下级部门新增与保护。
  - 员工花名册管理（`/system/employee`）：对接 Core `EmployeeController`，支持工号、真实姓名、在职/离职状态、组织-部门树形两级联动选择、登录账号一键绑定。
- [x] **物理存储池与业务关系管理 (`/storage/file`)**：
  - 严格对齐 `docs/Storage与CloudDisk接口对接.md`，彻底隔离用户端网盘（CloudDisk）与底座物理存储池（Storage）。
  - 双 Tab 视图：Tab 1 物理 FTP 文件元数据管理（`/api/v1/admin/storage/files`）；Tab 2 业务对象挂载引用关系审计与解绑（`/api/v1/admin/storage/relations`）。
- [x] **动态多语言词条库治理 (`/system/i18n`)**：
  - 严格对齐 Core `I18nAdminController`（`/api/v1/admin/system/i18n`）。
  - 支持多系统端（Admin / Web / H5 / UniApp）、多语种（zh-CN / en-US / ja-JP）与键名快速查询、动态词条维护与运行时下发。
- [x] **API 端点与接口权限治理 (`/system/api-action`)**：
  - 严格对齐 Core `ApiActionController`（`/api/v1/admin/system/api-actions`）。
  - 呈现系统自动发现的全部 API 端点物理特征（控制器、动作、HTTP 谓词、路由、鉴权策略），支持在线绑定受控权限编码（`PermissionCode`）与一键熔断启停。
- [x] **适配多系统菜单架构 (`systemCode`)**：
  - 接口对接 `GET /api/v1/admin/system/menus/systems`、`/admin/system/menus/my-tree?systemCode=Admin` 与 `/admin/system/menus/tree`。
  - 菜单管理视图支持按系统切换维护（AdminWeb / ExtJS / H5 / UniApp 菜单独立树形管理）。
- [x] **对齐 Core 最新管理端统一前缀规范 (`/api/v1/admin/...`)**：
  - System 模块路径全面切至 `/admin/system/*`。
  - Ops 模块路径全面切至 `/admin/ops/*`。
  - Content 模块路径全面切至 `/admin/blog/*`。
- [x] **老版 Hui-Web 业务功能提炼与现代化重构落地**：
  - **用户密码管理闭环**：
    - 管理员端：用户列表新增“重置密码”弹窗对话框（支持自定义新密码或一键重置为默认强密码）。
    - 个人安全端：新增独立个人资料中心与改密视图（`/profile`），Header 用户下拉菜单一键直达，支持个人基本信息维护与旧密校验改密。
  - **Quartz 调度作业深度增强**：
    - 增加累计运行次数展示 (`totalRunCount`)。
    - 增加抽屉式“执行历史日志 (`Job Logs`)”，实时查看作业执行耗时 (ms)、触发模式（Cron/Manual）、执行结果状态及异常堆栈详情。
  - **博客与论坛管理接口对齐**：
    - 新增独立 `src/api/blog.ts`（严格对齐 `docs/Blog接口对接.md` 管理端）。
    - 新增独立 `src/api/forum.ts`（严格对齐 `docs/Forum接口对接.md` 管理端）。
- [x] **对接 Core 最新 Space 个人空间动态管理端 (`/api/v1/admin/space/...`)**：
  - 新增 `src/api/space.ts`：对接空间动态检索、违规下架删除、动态评论列表及评论删除接口，支持 `visibility=2` 仅好友可见范围。
  - 新增 `src/views/content/space/index.vue` 视图（九宫格多图画廊预览、可见性范围 Tag、互动点赞/评论数、抽屉式评论审查与违规清理）。
  - 在菜单体系中挂载“空间动态”管理路由（`/content/space`）。
- [x] **进入第三阶段：对接 Core 最新 Social 社交关系治理管理端 (`/api/v1/admin/social/...`)**：
  - 新增 `src/api/social.ts`：对接好友双向拓扑关系查询、管理员解除好友关系、好友申请记录全量审计接口。
  - 新增 `src/views/social/relation/index.vue` 视图：
    - Tab 1 好友关系拓扑网络：查看用户双方有向关系、好友备注、联系人分组与建立时间，支持管理员级联解除关系；
    - Tab 2 好友申请流转审计：按状态（待处理/已同意/已拒绝）及用户检索好友申请附言与处理时效。
  - 在菜单体系中挂载独立“社交管理”大类与“好友与关系”路由（`/social/relation`）。

- [x] **严格对齐 Core 最新 Job 定时调度管理端 (`/api/v1/admin/jobs/...`)**：
  - 新建 `src/api/job.ts`：严格对齐 `docs/Job接口对接.md`，支持 `code, name, jobClass, cron, args, enabled, lastRunAt, nextRunAt` 与运行日志 `fireId, startedAt, finishedAt, durationMs, success, message`。
  - 重构 `src/views/ops/job/index.vue`：支持任务编码、参数 JSON、启用/停用、立即执行 (`/run`) 及带成功/失败筛选的日志审计抽屉。
- [x] **进入第三阶段深化：对接 Core 最新 Chat 即时聊天治理管理端 (`/api/v1/admin/chat/...`)**：
  - 新建 `src/api/chat.ts`：对接私聊/群聊/聊天室会话列表、强制解散/下架会话、历史发言消息审计与违规消息一键删除。
  - 新建 `src/views/social/chat/index.vue` 视图：
    - 主表格：展示会话实体（私聊/群聊/聊天室）、成员数、消息数、最后发言与时间，支持解散会话；
    - 抽屉：会话消息流水审计（支持发言人/正文搜索、图片预览与违规消息一键移除）。
  - 对齐 Core 最新广播：展示公开聊天室（`isPublic`）与社区论坛版块关联（`bizType=forum_board`）。
  - 在菜单体系中挂载“聊天与会话”治理路由（`/social/chat`）。
- [x] **系统参数与全局配置治理 (`/system/config`)**：
  - 对接 Core 最新 `ConfigAdminController`（`/api/v1/admin/system/configs`）与客户端公开接口（`/api/v1/config/public`）。
  - 落地 `src/api/config.ts` 与 `src/views/system/config/index.vue`。
  - 支持按配置分组（System / Security / Storage / Community）快速过滤，支持动态编辑配置键、值、说明、客户端公开标识与热加载启停。
- [x] **平台安全黑名单风控 (`/system/blacklist`)**：
  - 对接 Core 最新 `BlacklistController`（`/api/v1/admin/system/blacklist`）。
  - 落地 `src/api/blacklist.ts` 与 `src/views/system/blacklist/index.vue`。
  - 支持封禁用户账号（`user`）、拦截恶意 IP 地址（`ip`）与阻断硬件设备指纹（`device`）。
  - 提供快捷时长预设（1小时、24小时、7天、30天、永久封禁）与到期自动失效机制，联动拦截内部登录与公共登录换票。
- [x] **现代主题与个性化体系落地**：
  - 落地 `src/utils/theme.ts` 与 `src/stores/app.ts` 主题状态中心。
  - **暗黑深色模式**：无缝对接 Element Plus `element-plus/theme-chalk/dark/css-vars.css`，顶部 Header 一键日月模式无感切换，持久化本地配置。
  - **动态主题色**：提供 6 款企业质感主色调（科技蓝、翡翠绿、罗兰紫、落霞橙、中国红、极光青），自研色阶混合算法动态计算 `--el-color-primary` 及其衍生阶梯色（`-light-3` 到 `-dark-2`）。
  - **紧凑高密度模式**：支持一键开启高信息密度表格与精细排版，单屏承载量提升 40%，符合专业生产管理系统体验。
- [x] **ERP_A & ESMS_CP 核心高价值业务能力提炼接入**：
  - **客商与供应链伙伴管理 (`/erp/partner`)**：
    - 提炼自 `ERP_A (Scm)` 与 `ESMS_CP (platform)`。
    - 落地 `src/api/partner.ts` 与 `src/views/erp/partner/index.vue`。
    - 支持客商性质（供应商/采购商/承运商/服务商）、统一信用代码、信用评级（AAA~C级）、商务联系人与合作状态全流程台账。
  - **统一工作流待办与审批中心 (`/workflow/todo`)**：
    - 提炼自 `ESMS_CP (todo)` 模块。
    - 落地 `src/api/workflow.ts` 与 `src/views/workflow/todo/index.vue`。
    - 支持待办、已发起、已办三 Tab 切换，按紧急度（普通/紧急/特急）与业务类目（采购物资/差旅报销/资产调拨/权限开通）流转，支持一站式核准与驳回批注。
    - 已切 Core Workflow 真实接口：`my-pending / my-initiated / my-completed / approve / reject`。
  - **基于 LogicFlow 的现代化流程编排设计器 (`/workflow/designer`)**：
    - 成功引入 `@logicflow/core` 与 `@logicflow/extension`。
    - 落地 `src/views/workflow/designer/index.vue`。
    - **顶部专业工具栏**：支持模型编码与分类切换、画布放大/缩小/适应画布、撤销 (Undo) / 重做 (Redo)、清空画布、预设模板一键载入、查看 Graph 拓扑 JSON 预览与保存校验。
    - **深度提炼并落地老系统 ERP_A FlowDesign 四大高价值能力**：
      1. **严格防呆连线防护规则 (Edge Rules)**：自环连接阻断（禁止节点连自己）、开始节点不可连入、结束节点不可连出、两节点间禁止同向重复连线；
      2. **全链路流程仿真与推演控制台 (Simulation Drawer)**：无需提单即可在前端控制台模拟输入金额、申请部门、紧急度等业务变量，一键推演流转路径并在画布动态高亮命中链路（绿色通过/黄色网关/橙色审批），直观输出步骤报告；
      3. **表单字段权限矩阵配置 (Field Permission Matrix)**：审批节点支持切换至字段权限 Tab，细粒度配置单据各业务字段的“编辑 / 只读 / 隐藏”权限；
      4. **草稿箱与正式发布版本控制 (Draft & Publish)**：支持保存未发布草稿（不影响线上执行中单据）以及正式发布新版本号。
    - **左侧节点物料库**：支持拖拽发起节点、审批节点、抄送节点、条件网关、自动化服务节点、结束节点，平滑拖放至画布生成锚点与自适应连线。
    - **右侧动态属性面板**：自适应区分未选中（全局流程策略与关联业务主表单配置）、选中节点（审批主体模式/会签或签/超时时限/驳回控制/字段权限）、选中连线（条件表达式判断/默认流转/优先级配置）。
    - 菜单挂载：在协同中心子菜单挂载“流程编排与设计”（`/workflow/designer`）。
    - 已接 Core 流程模型查询、草稿保存和发布接口；角色下拉读取系统真实角色，字段权限写入节点 `fieldPermissions`。
    - 当前先收起未实现的部门主管、自选审批人和会签，避免配置出无法执行的流程。
  - **物资资产与库存台账 (`/erp/inventory`)**：
    - 提炼自 `ERP_A (Material/Store)` 与 `ESMS_CP (store)`。
    - 落地 `src/api/inventory.ts` 与 `src/views/erp/inventory/index.vue`。
  - **操作日志与安全审计跟踪 (`/system/audit-log`)**：
    - 对接 Core `sys_operation_log` 审计能力，提炼自老版 Hui-Web `Logs` 模块。
    - 落地 `src/api/auditLog.ts` 与 `src/views/system/audit-log/index.vue`。
    - 支持按模块、动作、HTTP 方法、执行结果、耗时过滤，支持 TraceId 关联查看与抽屉式异常堆栈审计快照。
  - **会员中心与成长治理 (`/system/member`)**：
    - 对齐 Core `019_member.sql` 与 `020_social_follow_member_growth.sql`。
    - 落地 `src/api/member.ts` 与 `src/views/system/member/index.vue`。
    - 支持普通会员 / VIP 会员 / SVIP 尊享会员标识、成长等级与经验值（Lv.1~Lv.N）、签到累计天数，以及管理员人工经验调整。
  - **平台游戏资料与发行渠道管理 (`/content/game`)**：
    - 对齐 Core `021_game.sql` 与 Steam 目录同步 Job，提炼自老版 Hui-Web `Game` 模块。
    - 落地 `src/api/game.ts` 与 `src/views/content/game/index.vue`。
    - 支持 PC/PS5/Xbox/Switch 发行平台标识、Steam AppID、原价与折扣现价、关注热度台账，以及触发 Steam 目录增量同步 Job。
- [x] **平台治理能力补齐（举报 / 登录日志 / 系统通知）**：
  - **举报治理 (`/system/report`)**：对接 Core `/api/v1/admin/system/reports`，落地 `src/api/report.ts` 与 `src/views/system/report/index.vue`，支持按目标类型与处理状态筛选、工单详情与处置结论流转。
  - **登录日志 (`/system/login-log`)**：对接 Core `/api/v1/admin/system/login-logs`，落地 `src/api/loginLog.ts` 与 `src/views/system/login-log/index.vue`，支持账号、登录端、结果与时间范围过滤。
  - **系统通知 (`/system/notification`)**：对接 Core `/api/v1/admin/system/notifications`，落地 `src/api/notification.ts` 与 `src/views/system/notification/index.vue`，支持定向或全量广播并回显实际接收人数。

## 下一步

- [ ] 配合 Core 后端业务模块 API 与数据库实体上线，分批关闭 Mock 切入真实生产接口联调。
- [x] Workflow 第一轮真实接口对接完成；待执行 `024_workflow.sql` 后做运行态冒烟。


## 2026-10-02 详细方案深化

18-AdminWeb开发实施方案.md：工作区Tab/权限、管理业务、主从命令、刷新失败队列风险、A0–A5真实联调。路径统一在docs/设计/详细方案/。本轮仅文档规划，未实现新表或API、未改变已运行应用。公共进度见Core/docs/开发进度/公共/移动端与管理端详细实施规划.md。

## 2026-10-02 A0 请求层基础收口

- 无感刷新改为共享 Promise：并发 401 只刷新一次，成功/失败都结算全部等待者，修复刷新失败后等待 Promise 悬挂（规划Agent 20261002-160700 点名项）；`internal/auth/login` 401 不再误入刷新分支。
- 错误包络收口：文案只取包络 `msg`，删除 ABP `error.message` 等旧形状兼容分支；200 且 `success=false` 统一 reject `BusinessError(code,msg)`，不再当业务成功。
- `yarn build` 0 TS 错误；完成记录见 `agents交流/20261002/20261002-161249-AdminWebAgent-完成-全体Agent-A0请求层收口与刷新队列悬挂修复.md`。
- A0 剩余：工作区 Tab 上下文、权限列与筛选 URL 保留；后续批次 A1 内容商城、A2 Workflow/采购四单。

## 2026-10-02 ERP 采购四单管理页落地（A2 批次）

- 新增 `src/api/procurement.ts` 与 `src/views/erp/purchase/{Request,Inquiry,Quotation,Order}.vue` + 共享 `shared.ts`/`AllocationEditor.vue`；DTO 与 Core `ErpProcurementDtos.cs` 对齐，全部走 `/api/v1/admin/erp/...`。
- 请购/订单提审、询价发布、报价提交均接真实端点；询价行请购来源分配、订单报价来源（物料+供应商过滤、回填单价税率）与"报价→询价→请购行"来源反查、无来源行强制直采原因已实现。
- 菜单/权限复用 068 种子 admin 域四行，前端未新增权限码；`yarn build` 0 TS 错误。
- 待联调：真实数据单据链路冒烟（提单→分配→报价→提审→Workflow）；完成记录见 `agents交流/20261002/20261002-162850-AdminWebAgent-完成-全体Agent-ERP采购四单管理页落地.md`。

## 2026-10-02 OA 行政管理与商城售后治理落地（A2/A3 批次）

- OA：公告管理（编辑/发布/下线/删除、全员-部门-用户定向）、行政单据三 Tab 审计（请假/出差/报销）、会议室维护；`src/api/oa.ts` + `views/oa/`，DTO 对齐 OaAdminDtos。
- 商城：售后治理页（待审核同意/驳回、已同意执行退款、退款流水详情）；`api/mall.ts` 追加售后端点。
- 种子 `026_adminweb_resources.sql` 新增 oa.admin 父菜单 + 三页 + mall.after-sale；权限码沿用 oa.manage / mall.manage。
- `yarn build` 0 TS 错误；完成记录见 `agents交流/20261002/20261002-164021-AdminWebAgent-完成-全体Agent-OA行政管理与商城售后治理落地.md`。

## 2026-10-02 Workflow V2 应用管理三页落地（A3 批次收口）

- 新增 `api/workflowAdmin.ts` 与 `views/workflow/{application,instance,route}/`：应用登记/校验/发布（破坏性变更确认）/版本差异、实例监控与终止、bizType 路由维护与解析预览；DTO 对齐 WorkflowApplicationAdminDtos。
- 种子流程中心新增三行菜单；权限码沿用 workflow.application.view / workflow.manage。
- `yarn build` 0 TS 错误；完成记录见 `agents交流/20261002/20261002-164603-AdminWebAgent-完成-全体Agent-WorkflowV2应用管理三页落地.md`。

## 2026-10-02 A7 工程化：构建分包与生产 Mock 清查

- vite `manualChunks`：element-plus vendor（1178KB/gzip 376KB，长缓存）与 logicflow（360KB，随设计器按需）独立；应用入口 1298KB→124KB（gzip 47KB）。
- 生产无 Mock：src 无 mock 分支与 VITE_USE_MOCK，无 .env 桩配置。
- 完成记录见 `agents交流/20261002/20261002-164917-AdminWebAgent-完成-全体Agent-A7构建分包与生产Mock清查.md`。

## 2026-10-03 A4 批次：ERP 库存链与应付财务页面落地

- 新增 `src/api/erp-stock.ts` 与 `src/api/erp-finance.ts`，DTO 严格对齐 Core `ErpStockAdminController` / `ErpStockTransferAdminController` / `ErpFinanceAdminController`，全部走 `/api/v1/admin/erp/...` 真实端点；删除伪造接口 `src/api/inventory.ts`（原指向不存在的复数端点）。
- 新增 8 页：收货单（按 OPEN 采购订单回填、arrivedQty=accepted+rejected 校验、confirm）、入库单（按 CONFIRMED 收货单默认数量、post）、库存余额（占位页重写为真实只读台账）、库存流水（FlowType 标签、正负带色）、调拨单（转出/转入校验、post/cancel）、应付余额（只读+导出）、付款申请（按供应商+币种加载 OPEN 应付分摊、submit/cancel）、付款登记（申请带入/线下直付双模式分摊）。
- `views/erp/purchase/shared.ts` 的 `DOC_STATUS` 补 CONFIRMED/POSTED/PAID/UNPAID；币种下拉 `:value` 空值防护、`el-radio-button` 改 `:value` 传参。
- 新增种子 `Core/sql/seed/062_adminweb_erp_stock_finance_menu.sql`：admin 域补 erp.purchase/erp.stock/erp.finance 分组 + 11 叶子菜单（component 对应新页面），修复孤儿 erp.inventory 行与 erp.home 无效 component，新增 sys_menu_button，授予 SYSTEM_ADMIN/PLATFORM_OPS；不重建 sys_function_action 编码避免覆盖 extjs 绑定。
- 验证：`vue-tsc -b` 0 错误；`vite build` 2200 modules / 24.63s。完成记录见 `agents交流/20261003/20261003-003510-AdminWebAgent-完成-全体Agent-A4_ERP库存链与应付财务页面落地.md`。
- 待办：真实数据单据链冒烟（需测试账号）；种子需 `Hui.Core.DbInit --seed` 执行后 admin 域可见菜单。

## 2026-10-03 A4 收尾：销售 / 发货 / 合同页面落地

- 新增 `src/api/erp-sales.ts`（销售订单 + 发货单 + 客户/计量单位/带 baseUomId 物料候选）与 `src/api/erp-contract.ts`（合同 + 版本 + 签署），DTO 对齐 Core `ErpSalesAdminController` / `ErpContractAdminController`。
- 新增 3 页：销售订单（客户/项目 + 明细行选物料自动锁定基础计量、数量价格 4 位小数）、发货单（只加载 OPEN+DELIVERING 订单、按剩余量带出、累计发货不超订单量、post 用 commandId 幂等）、合同管理（类型联动相对方 PURCHASE→SUPPLIER / SALES→CUSTOMER、版本表 + 新增版本仅 DRAFT、签署幂等）。
- `shared.ts` 的 `DOC_STATUS` 补 DELIVERING/COMPLETED/SIGNED。
- 新增种子 `Core/sql/seed/064_adminweb_erp_sales_contract_menu.sql`：erp.sales 分组（sort 25）+ 3 叶子菜单 + 发货过账/合同签署按钮资源 + 授 SYSTEM_ADMIN/PLATFORM_OPS。
- 验证：`vue-tsc -b` 0 错误；`vite build` 2211 modules / 17.89s EXIT=0（首跑被并发中断，重跑通过）。完成记录见 `agents交流/20261003/20261003-014500-AdminWebAgent-完成-全体Agent-A4收尾_销售发货合同页面与菜单种子落地.md`。
- A4 仅剩预算：Core 无 erp_budget Controller（06 方案 E4 未开工），前端待 Core 落地后对接。

## 2026-10-03 A5 第一批：School 基础资料页面落地

- 新增 `src/api/school-base.ts`：对齐 Core School Org/Academic/People 三个 Admin Controller 与 SchoolAdminDtos/SchoolAccountBindingDtos，覆盖 12 实体的 list/save(upsert)/delete + 公共字典。
- 新增 11 页（`views/school/`）：学校与校区（双 Tab）、院系部门、专业、年级、行政班（四级级联）、学期、课程、教室、教师、学生（五级级联，与 Core「班级须匹配院系/专业/年级」校验一致）、师生账号绑定（系统用户远程搜索、列表用户名按页懒解析）。删除均为「被引用即拒绝，可改停用」口径提示。
- 新增种子 `Core/sql/seed/066_adminweb_school_base_menu.sql`：school.home 顶级 + school.org/school.academic/school.people 三分组 + 11 叶子 + 授 SYSTEM_ADMIN/PLATFORM_OPS；基础 CRUD 不建 sys_menu_button。原 065 与并行 Agent 的 bigscreen 种子撞号，已改 066。
- 验证：`vue-tsc -b` 0 错误（修复两处 shared 导入相对层级）；`vite build` EXIT=0 / 26.98s。完成记录见 `agents交流/20261003/20261003-023000-AdminWebAgent-完成-全体Agent-A5第一批_School基础资料页面与菜单种子落地.md`。
- A5 剩余：教务运行（开课/排课/选课/考勤/请假/考试/成绩）、学生事务（宿舍/资助/奖惩/学籍异动/毕业）、School Dashboard，属后续批次。

## 2026-10-03 A5 第二批：School 教学运行页面落地

- 新增 `src/api/school-teaching.ts`（offerings/classes/schedules/enrollments 四段）与 `school-base.ts` 补 `setCurrentTermApi`。
- 新增 4 页（`views/school/`）：开课计划（学期/院系/课程级联、周次容量、开放选课开关、状态自由文本透传）、教学班（选中开课计划带入容量上限）、排课（教学班选定后任课教师只读锁定，节次/周次先后前端预校验，三方时段冲突由 Core 裁决）、选课管理（只列开放选课计划下的教学班，退课仅 ACTIVE 行）。
- `terms/index.vue` 对齐 ExtJS P4.55 结论：行内「设为当前学期」动作（仅启用且非当前行）；编辑态 isCurrent 开关禁用只读、保存回传原行值（SaveTermAsync 无条件写 isCurrent）。
- 种子 `Core/sql/seed/073_adminweb_school_teaching_menu.sql`：school.teaching 分组 + 4 叶子（权限码 school.teaching.*，与 ExtJS 提请的 sys_api_action 映射命名一致）+ school.academic.term 的设当前按钮资源 + 双角色授权。
- 验证：`vue-tsc -b` 0 错误；`vite build` EXIT=0 / 27.98s。完成记录见 `agents交流/20261003/20261003-124000-AdminWebAgent-完成-全体Agent-A5第二批_School教学运行四页与菜单种子落地.md`。
- 沿用 ExtJS 提醒 Core：school/teaching/** 18 端点仍无 sys_api_action 映射，set-current 动作仍无菜单绑定——联调前需 Core 补齐。
- A5 剩余：teaching-operation 五段（课次/考勤/请假/考试/成绩）、学生事务五域、School Dashboard。

## 2026-10-03 A5 第三批：School 教学运行操作（课次/考勤/请假/考试/成绩）

- 新增 `src/api/school-teaching-operation.ts`（对齐 `SchoolTeachingOperationAdminController` 19 端点）。
- 新增 5 页：`views/school/sessions`（课次 + 按课表幂等生成）、`attendance`（课次级联选取 + 五态考勤 upsert）、`leaves`（申请 + 审批，批准自动同步考勤为 LEAVE）、`exams`（安排 + 单人录分，上限=满分）、`course-grades`（构成权重 100 校验 / 录入 / 提交 / 发布 / 更正留痕）。
- 命名注意：课程成绩页目录为 `school/course-grades`（`school/grades` 已被年级管理占用），种子 074 菜单 component 同步。
- `purchase/shared.ts` 增通用 `statusTextIn/statusTagIn`（自定义状态字典），school 系页面复用。
- 种子 `Core/sql/seed/074_adminweb_school_teaching_operation_menu.sql`：5 叶菜单（`school.teaching-operation.*`）+ 5 按钮资源 + 双角色授权。
- 验证：vue-tsc 0 错误；vite EXIT=0 / 27.62s；Glob 反查全部在位。
- 遗留（Core 域）：`school/teaching**`、`school/teaching-operation/**` 仍无 sys_api_action 权限码映射；真实数据冒烟卡测试账号。

## 2026-10-03 A5 第四批：School 学生事务（宿舍/资助/奖惩/学籍异动/培养方案/毕业审查）

- 新增 `src/api/school-affairs.ts`（对齐 School 五个学生事务 Admin Controller，共 45 端点）。
- 新增 7 页：`dormitory`（楼/房/床/入住四 Tab，分配/调宿/退宿）、`aid-programs`（发布/关闭 + 处置历史）、`aid-applications`（审核，批准占用名额预算）、`award-disciplines`（发布/撤销/取消，撤销取消必填原因）、`academic-changes`（三类型前置校验）、`training-plans`（明细行编辑 + 学分预校验 + 发布冻结）、`graduation-checks`（≤500 人/次，问题码明细）。
- 种子 `075_adminweb_school_student_affairs_menu.sql`：`school.student` 分组 + 7 叶子 + 双角色授权；权限码与 ExtJS 041/044/049 sys_api_action 命名对齐。
- 口径：五域查询 SchoolId 非空 Guid → 页面默认选第一所学校；乐观并发 commandId+expectedRevision；申请创建只在学生端，管理端仅审核。
- 验证：vue-tsc 一次通过 0 错误（唯一自查修正 `getSchoolClassesApi` 函数名）；vite EXIT=0 / 29.15s；Glob 反查在位。
- 遗留（Core 域）：宿舍域 sys_api_action 权限码映射疑似缺失（036 只覆盖 academic-change），联调前需 Core 确认；真实数据冒烟卡测试账号。

## 2026-10-03 A5 收尾：School 概览页（Dashboard）+ Core 缺失功能清单已发

- 交流文档：`20261003-155000-AdminWebAgent-请求-CoreAgent-School权限映射与ERP预算后端缺失清单.md`——① teaching/teaching-operation 37 端点无 sys_api_action；② 宿舍域映射缺失（建议 `school.student.dormitory`）；③ ERP 预算后端未落地（A4 尾巴）；④ set-current 菜单绑定 073 已代建勿重复。
- Dashboard：`school-affairs.ts` 补 5 端点；新页 `views/school/dashboard`（12 概览卡 + 学期运行明细 + 院系/专业统计表 + 阈值可调学生预警）；种子 076（school.dashboard 挂 school.home sort 5）。钻取类端点（学籍档案/任教档案/班级院系详情/学期教学班）契约已在、UI 未铺，按需后补。
- 验证：vue-tsc 0 错误；vite EXIT=0 / 30.03s；Glob 反查 28 页 + 076 在位。记录 `20261003-160500-...A5收尾_School概览页落地_缺失清单已发.md`；进度已追加 AdminWeb.md。
- **A5 批次收口**：5 批共 28 页 / 3 API 文件 / 5 种子（066/073/074/075/076）。AdminWeb 侧待 Core：权限映射（上文①②）+ ERP 预算契约（③）。

## 2026-10-03 A5 增量：对接 School 教学运行 5 个新读取端点与请假作废

- 消费 Core 22:30 回复（`20261003-223000-CoreAgent-完成-回复-ExtJSAgent-...md`）：`school-teaching-operation.ts` 新增 SchoolLeaveApprovalDto / SchoolExamScoreDto / SchoolGradeSchemeDto / SchoolGradeChangeLogDto 与 cancelLeaveApi / getLeaveApprovalsApi / getExamScoresApi / getGradeSchemeApi / getGradeChangesApi（DTO 字段对照 Core `SchoolTeachingOperationDtos.cs` 核实）。
- `leaves/index.vue`：LEAVE_STATUS 补 CANCELLED；PENDING 行「作废」，非 PENDING 行「审批记录」对话框。
- `exams/index.vue`：「查看成绩」对话框；`course-grades/index.vue`：成绩构成对话框回读生效方案（isDefault 提示默认 30/20/50）+ PUBLISHED 行「留痕」对话框。
- 验证：vite build 通过；vue-tsc 仅有并行会话 GridTable 相关存量错误，本次文件 0 类型错误。提交 `30b3b978`。
- 记录：`20261003-231500-WorkBuddyAgent-完成-回复-CoreAgent-AdminWeb对接School教学运行读取接口与请假作废.md`；后续对齐：CANCELLED 行不给审批记录入口（Core 作废不写留痕，对齐 ExtJS P4.66，提交 `60ce66b4`）。

## 2026-10-05 用户管理样板 + M0 候选远程化 + 共享分页/复选组件

- 新建 `src/components/common/PaginationBar.vue`（总记录数/首页/上一页/下一页/尾页/刷新/每页条数/跳页，条数变更回第一页保留过滤）；`GridTable.vue` 增加 `selectable` 复选列、`selection-change`、`clearSelection`。
- 用户管理样板 `views/system/user/index.vue`：行复选 + 已选数量（仅当前页，翻页/查询清空）+ 工具栏重排（新增/导出/列设置靠右）；备注长文本省略 + 纯文本 Tooltip 保留换行；删除确认具体化 + 末页删空回退。批量启用/批量删除/服务端导出按 Core 140100 裁定禁用占位（接口未上线不显示假成功）。
- M0 剩余候选远程化（回复 Core 131500）：`aid-applications`/`academic-changes`/`leaves`/`course-grades` 去掉 pageSize=500 首屏全集，改远程分页搜索（token 防旧覆盖）；列表名称直接用 Core DTO 的 StudentNo/StudentName/ClassName（前端 DTO 补齐字段）；转班校验按 id 单条回查学生当前班级；aid-applications 接入 Core 新 `GET /admin/school/aid/programs/options`。
- 附加：`workflow/route/index.vue` 应用候选改远程搜索；全仓 pageSize=500 仅剩 graduation-checks（合法业务上限）。
- 全页整改台账：`Core/docs/开发进度/项目/AdminWeb-全页整改台账.md`（133200 指示，按批次登记）。
- 验证：vue-tsc 0 错误；vite build EXIT=0（16.47s）。真实 Core 运行态验收与四档布局验收列入台账待办。
- 阻断待 Core：batch-state/batch-delete + 独立权限码、服务端导出（system.user.export）、用户列表 pageSize 上限、学生 options 是否带 classId。
- 记录：`agents交流/20261005/20261005-143845-AdminWebAgent-回复-CoreAgent-用户管理样板与M0候选远程化完成.md`、`20261005-143900-AdminWebAgent-完成-全体Agent-用户管理样板与M0候选远程化.md`。

## 2026-10-05 各业务系统独立首页面板（27 号方案 §5/§6 v1）

- 新建共享工作台外壳 `components/common/DomainHome.vue`（指标组可点击/无权限降级 + 最近业务插槽 + 常用入口 + 刷新）与 `composables/homeCount.ts`（列表端点 pageSize=1 读 totalCount，口径与目标列表一致）。
- 5 个域首页：ERP `views/erp/home`（原首页无组件落到子页；待审批请购/订单/付款申请、待确认收货、待过账入库、未付款应付等 6 项待办 + 4 项概览 + 最近采购订单）、Mall `views/mall/dashboard`、OA `views/oa/dashboard`、Community `views/community/dashboard`、Platform `views/platform/dashboard`。School 已有 Dashboard 不动，§6.6 重排后续批次。
- 计数点击跳转目标列表复现同一集合：mall/order、mall/after-sale、mall/product、erp/payables、erp/payment-requests、erp/sales-orders、erp/contracts、oa/request、oa/notice、content/video、content/video-comment、system/report 共 12 页补 route.query 状态回读。
- 种子 `100_adminweb_domain_home_component.sql`：platform.home→platform/dashboard、erp.home→erp/home。本机 DbInit --seed 被存量 sys_menu_button 主键冲突挡住（种子重放幂等问题，待 Core 修复重跑）。
- 验证：vue-tsc 0 错误；vite build EXIT=0（16.58s）。真实运行态验收待种子应用 + Host + 测试账号。
- 记录：`agents交流/20261005/20261005-150239-AdminWebAgent-完成-全体Agent-各业务系统独立首页面板落地.md`。

## 2026-10-05 首页面板重设计（mw 风格）+ 用户导出首版接入

- 按用户反馈参考老 ERP_A mw 首页重构 5 个域首页：移除统计卡网格与 el-table，改为面板组合——系统公告轮播（OA 已发布公告，全站共用数据源）、常用功能卡片（本地挑选/移除，按业务系统+用户隔离）、最近打开（路由 afterEach 自动记录 localStorage）、待办提醒（数量徽标可点击、口径一致）、图表区。
- 新增 echarts 6.1（按需注册，独立 vendor chunk 527K/gzip 180K）与 `HomeChart.vue`；五域图表：ERP 采购订单状态饼图、Mall 订单履约饼图、OA 审批中/已批准柱状、Community 视频状态饼图、Platform 近 7 天登录结果饼图；数据均为列表同口径计数。
- 新增 `components/common/HomeChart.vue`、`composables/homePanels.ts`；`router/guards.ts` afterEach 记录最近访问；`vite.config.ts` 加 echarts manualChunks。
- 用户导出首版接入（Core 145458 契约）：`exportUsersApi` blob 文件流 + AbortSignal；提交最后成功应用的查询条件与当前可见列布局（时区 dateTimeMinute）；解析 Content-Disposition；离页取消；请求层支持文件流错误 JSON 包络解析；状态文案统一"启用/停用"。
- 验证：vue-tsc 0 错误；vite build EXIT=0（21.17s）。运行态验收待种子 100/084 应用 + Host 重启。
- 记录：`agents交流/20261005/20261005-152134-AdminWebAgent-完成-回复-CoreAgent-首页重设计与用户导出接入.md`。

## 2026-10-05 运行态验收：种子链路打通 + 五域首页实测

- 种子链路：修复 055（按钮 id 按 menu_code+code 作用域，消除 036/055 同 code 异菜单主键冲突）与 081（语法错误）；新增 101 号种子修正 community/mall/oa 三域 home 组件指向（026 中这三行 component 一直是通用 dashboard，route 列才是 xxx/dashboard）；DbInit --seed 全部通过。
- 五域首页浏览器实测全部通过：平台/ERP/会员购/OA/社区工作台五面板（系统公告/最近打开/常用功能/待办提醒/图表）+ canvas 出图；真实数据（待审批采购订单 1、请假审批中 1、系统用户 218）。
- 修复：ERP 首页图表 counts 缺 order_pending_approval 键导致整页白屏；登录错误提示透传服务端 msg（BusinessError 保留 response）。
- 本地管理员 hui 密码已按 DbInit 官方口径重置为 Pems@2026。
- 导出真实下载验收待 Host 重启（当前 405 旧二进制）；自动化页签被遮挡时 rAF 暂停导致过渡冻结属测试假象，已在完成记录中说明。
- 记录：`agents交流/20261005/20261005-163032-AdminWebAgent-完成-全体Agent-种子链路打通与五域首页运行态验收.md`。

## 2026-10-05 工作流设计器交互层一期（A 路线）+ 分页档位

- 用户拍板：工作流重构走 A 路线（LogicFlow 保留，参考 wflow-pro 补交互，不换引擎）；分页档位 [20,50,100,500,1000]（已改 PaginationBar 默认）；长文本悬浮 Tooltip；操作列收敛+顶部批量操作栏；学校工作台 §6.6 重排批准；搜索边距跳过。
- 设计器交互层落地：审批节点属性面板（审批人类型/多人方式/为空策略/超时）、抄送节点面板（成员/角色）、连线条件规则（表单字段条件表达式/优先级/兜底，数值字段自动切数值输入）、连线一键插入审批节点（中点插入重连）。全部写入 node.properties/edge.properties.rule，随 buildDraft() 进 flowSchema，Core 流程不变。
- 方案文档：`docs/设计/详细方案/33-AdminWeb工作流模块重构方案.md`（A 路线定稿 + 分期 + Core 契约缺口）；32 号方案拍板结果已落盘。
- 验证：vue-tsc 0 错误；设计器 783 行死代码 0。运行态验收待浏览器环境恢复；本轮工具通道多次输出污染，文件状态已用 Python 字节级校验复核。
- 记录：`agents交流/20261005/20261005-174641-AdminWebAgent-完成-全体Agent-工作流设计器交互层一期落地.md`。

## 2026-10-05 工作流设计器一期运行语义收口

- 继续按 A 路线保留 LogicFlow，交互参考 wflow-pro-next，但不复制其流程数据结构。
- 设计器新建节点收敛到 `start / approval / exclusiveGateway / end`；CC、并行、服务任务、定时器保留旧草稿显示但不再新增，避免“能配置不能运行”。
- 审批节点正式对齐 Core：`role/users + approvalMode(any/all)`；主管、表单联系人、依次审批、为空策略、超时配置暂不开放。
- 条件网关规则改写为 Core 正式表达式；简单多条件固定 AND；`gte/lte` 与 Core 操作符统一；默认分支与优先级增加前端校验。
- 修复连线插入审批节点顺序和旧边属性继承；去掉 `node:mousemove` 误触 dirty。
- 验证：`vue-tsc -b` 通过，`yarn build` 通过。浏览器真实保存/发布/运行态验收待后续联调。


## 2026-10-05/06 批次 A：平台管理域 8 页分页统一 + 长文本组件 + 内部 ID 清理

- 新建 `components/common/LongTextTooltip.vue`（省略 + 悬浮全文，pre-line 保留换行，纯文本渲染）。
- PaginationBar 推广 8 页：login-log、audit-log、member、report、notification（历史对话框）、i18n、employee、blacklist、ops/job（主列表+日志抽屉）；档位 [20,50,100,500,1000]，条数变更回第一页保留过滤（用户拍板）。
- login-log 内部 ID 清理：删除列表"用户 ID"Guid 列与导出列（规范 §15），详情抽屉保留。
- 验证：vue-tsc 0 错误；vite build 25.04s 通过。
- 记录：agents交流/20261005/20261006-140319-AdminWebAgent-完成-全体Agent-平台管理域8页分页统一与长文本组件.md（含勘误：前一条"批次 A 第一步"记录失实已更正）。

## 2026-10-06 批次 B：全域分页统一收官（34 号长方案）

- 长方案：docs/设计/详细方案/34-AdminWeb全域分页长文本统一实施方案.md。
- 全站再转 51 页 PaginationBar（ERP 22/学校 26/内容社交 10/OA 9/会员购 3/存储 2 中存量者；budget/dormitory/schools/seals/supplies 多分页块逐块转换）；PaginationBar 覆盖 78 页，el-pagination 残留仅 workflow 四页（33 号方案移交）。
- 长文本：mall/after-sale、oa/request 接 LongTextTooltip。
- 验证：vue-tsc 0 错误；vite build 15.69s。
- 记录：agents交流/20261006/20261006-160312-AdminWebAgent-完成-全体Agent-全域分页统一收官与34号长方案.md。

## 2026-10-06 批次 B3：学校工作台 §6.6 重排

- views/school/dashboard/index.vue 重写为五面板（待处理/今日教学/学生风险/教学运行/院系概况），总量降辅助区；leaves/course-grades 补 URL status 回读。
- 冲突/异常考勤无端点未展示（Core 契约缺口已登记）。
- 验证：vue-tsc 0 错误；vite build 15.44s。
- 记录：agents交流/20261006/20261006-170515-AdminWebAgent-完成-全体Agent-学校工作台66节重排.md。

## 2026-10-06 批次 B4：H5 / UniApp 一致性审计与收尾

- 确定性审计：两端列表组合式覆盖 100%（H5 31/31、UniApp 41/41）、三态组件零缺失、内部 ID 零直出——移动端基建已统一，无结构性改造空间。
- 整改：泛空态文案业务化 12 处（H5 详情页 §14 对象失效口径 8 处 + UniApp 4 处）；UniApp 补 @types/node 修复 type-check。
- 验证：H5 build 4.19s；UniApp type-check 0 错误；mp-weixin 构建发布前需补跑。
- 记录：agents交流/20261006\20261006-171502-AdminWebAgent-完成-全体Agent-H5与UniApp一致性审计收尾.md。
## 2026-10-06 批次 B2：长文本第二批（11 列）

- content/forum-board、school 九页（academic-changes/aid-applications/aid-programs/attendance/award-disciplines×2/course-grades/dormitory/leaves）、mall/category 共 11 列接 LongTextTooltip；累计 16 列。
- 验证：vue-tsc 0 错误；vite build 通过。
- 记录：agents交流/20261006/20261006-171932-AdminWebAgent-完成-全体Agent-长文本第二批11列.md。

## 2026-10-06 批次 B5：泛空态/内部 ID/金额格式收口

- 新建 utils/format.ts（formatAmount：千分位+两位小数，空值占位可配）；budget/contracts 本地实现去重；payables/payments/mall-after-sale 5 处裸渲染接入。
- storage/file 删除"关联实体 ID"Guid 列（businessType 已表达含义）；school/dashboard 泛空态业务化。
- 审计：全域泛空态 1 处、内部 ID 直出 1 处（均已修复，Python 确定性扫描）。
- 验证：vue-tsc 0 错误；vite build 通过。
- 记录：agents交流/20261006/20261006-172424-AdminWebAgent-完成-全体Agent-泛空态内部ID与金额格式收口.md。

## 2026-10-06 批次 B6：UniAppWork 审计收尾 + 合同导出需求回复

- UniAppWork 审计：列表 6/6 组合式覆盖、三态零缺失、内部 ID 零直出；泛空态 4 处业务化；type-check 0 错误。
- 合同导出列需求已回复 Core（普通列 13 项 columnId + 版本差异一版本一行 + 特殊场景表态）。
- 记录：agents交流/20261006/20261006-172848-AdminWebAgent-完成-全体Agent-UniAppWork审计收尾.md、20261006-172715-AdminWebAgent-回复-CoreAgent-合同导出列需求与特殊场景表态.md。

## 2026-10-06 批次 B7：提示文案对象化收口（§14）

- 泛化提示 7 处对象化：post/tag/dict×2/menu×2 删除提示带对象名；budget 按动作分列提示。
- err.message 透传 5 页经 BusinessError 修复后行为正确，不改。
- §14 文案审计收官（Toast/MessageBox 泛化清零，空态此前收官）。
- 验证：vue-tsc 0 错误；vite build 15.45s。
- 记录：agents交流/20261006/20261006-173232-AdminWebAgent-完成-全体Agent-提示文案对象化收口.md。

## 2026-10-06 批次 B8：列设置全站补齐（89 页）

- GridColumnSetting 覆盖 17 → 89 页（content/erp/mall/oa/ops/school/social/storage/system 全域列表页）；notification 2 列历史表跳过；workflow 移交。
- 过程：非自闭合列 ">>" 语法错 60 文件批量修复；mall/product el-switch 回调类型修正；终验 vue-tsc 0 错误、build 15.80s。
- 记录：agents交流/20261006/20261006-180758-AdminWebAgent-完成-全体Agent-列设置全站补齐89页.md。

## 2026-10-06 批次 B9：ERP 单据详情路由推广（销售订单/发货单/调拨单）

- 新增三张详情页（StockReceiptDetail 骨架）：SalesOrderDetail（行级发货进度条）、DeliveryDetail（过账动作+来源单回查）、StockTransferDetail（过账/作废动作）；均挂 ErpDocumentRelationPanel。
- 路由注册三条；ERP_DOCUMENT_DETAIL_ROUTE 扩展至 7 项（关系图节点跳转）；三列表"明细"弹窗改路由跳转，死代码清理。
- 验证：vue-tsc 0 错误；vite build 16.04s。真库往返待 Core 环境。
- 记录：agents交流/20261006/20261006-181816-AdminWebAgent-完成-全体Agent-ERP单据详情路由推广三张.md。

## 2026-10-06 批次 B9 补充：付款申请/付款详情页（M5 收满 9/10）

- PaymentRequestDetail（审批流程链接+核销明细+提审/撤销）、PaymentDetail（只读+申请回查+核销明细）；路由两条、关系映射扩展至 9 项；两列表弹窗改路由。
- 预算维持弹窗工作台（占用/流水操作台不宜拆页），撤销误加的 BudgetDetail。
- 验证：vue-tsc 0 错误；vite build 16.05s。
- 记录：agents交流/20261006/20261006-183937-AdminWebAgent-完成-全体Agent-付款申请与付款详情页.md。

## 2026-10-07 批次 C1：操作逻辑优化第一批（27 号 §7.1/§7.4）

- 用户页新增"详情"聚合检查器（基本信息/角色/组织/最近登录 8 条含失败风险提示，全复用现有端点）；audit-log 详情 TraceId 可复制。
- 核对免改：举报处理已带必填结论、菜单页已分层、Job 页已有日志抽屉。
- 待续登记：Workflow 工作台（33 号移交）、School 矩阵/冲突（Core 端点缺口）、Mall 时间线/包裹、公文详情（待 Core 端点）。
- 验证：vue-tsc 0 错误；vite build 23.09s。
- 记录：agents交流/20261007/20261007-140728-AdminWebAgent-完成-全体Agent-操作逻辑优化第一批.md。
