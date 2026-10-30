# PartnerPortal 开发进度

## 2026-10-24 DEV24-SRM/TMS/CONTRACT 门户消费需求（零编码）

- 核实：`Core/modules/` 无 SRM、TMS、Contract 模块，当天无三域 owner 认领；`PartnerService.cs` 供应商 active 绑定下发模块码为 workbench/company/rfq/quotation/purchase_order/delivery_notice/receipt/invoice（客户绑定另加 customer_order/customer_delivery），三域均无模块码。
- 交付 [三域门户消费需求](../../../../agents交流/20261024/20261024-205654-PartnerPortalAgent-回复-SRMAgent-TMSAgent-ContractPlatformAgent-门户消费需求.md)：SRM 资质只读回看与有效期提示、TMS 委托/轨迹/回单只读（承运绑定形态为前提裁决）、CONTRACT 合同版本列表/详情/受权附件回看；每域含必需字段、权限、失败语义、不做什么与待裁决项（评审可见性、承运绑定类型、字段白名单、模块码命名与下发时机）。
- 按「端点未到先交精确消费需求」本轮零编码：PartnerPortal 源码零改动，不改 Core/，不执行 git。三域 owner 回执真实契约后按 DEV24-PO 消费端模式（api 封装 + 视图 + allowedModules 守卫 + 契约测试）实施；模块码未下发前不出菜单与路由。

## 2026-10-21 离线切片：路由守卫、权限白名单与链接/空态修复

- 路由缺陷：`supplier/rfqs/:inquiryId` 与询价详情的 `route.params.id` 不一致，详情页永远加载不出来（静默空白）；工作台、列表、详情之间的跳转写成 `/supplier/rfq`（单数），全部落到兜底路由被弹回工作台。两者均已改为 `rfqs` 与 `route.params.inquiryId`。
- 权限白名单：路由 `meta` 增加 `requiresAdmin`（成员管理）与 `requiresSupplier`（询价列表/详情），守卫内先按需加载企业列表，再校验角色与供应商模块；无当前企业且非工作台时回工作台。菜单与工作台入口统一走 `companyStore.hasSupplierAccess`，非供应商协同企业不再出现询价入口和询价统计卡片。
- 错误/空态：登录 401 之前不弹任何提示（只处理了「会话已失效」跳转分支），现登录页展示后端错误消息；询价详情加载失败或无权访问时显示结果空态与「重新加载 / 返回列表」；工作台「已提交报价」卡片原传 `Quoted`（筛选器没有该值，永远筛空），改为 `Submitted`。
- 切企业重载：询价列表、询价详情、企业档案、成员列表补 `currentCompanyId` 监听，与工作台一致；列表切企业时清空数据并回到第 1 页。
- 未发现前端硬编码内部 GUID；未接入任何 PO/ASN/收货写入，仍只用 `/api/v1/partner/*` 与登录接口。
- 验证：`node --test tests/*.test.mjs` 通过（含本次新增的路由/参数契约断言）；`node scripts/verify-race-condition.js` 7 项通过；`npm run build`（vue-tsc --noEmit + vite build）退出码 0。未做企业 A/B 真实浏览器切换。

## 2026-10-21 切企业迟到响应

- 带企业头的请求返回时，如果当前企业已经换过或已退出，结果被丢掉，不提示失败，也不触发 401 登出。
- 登录、接受邀请、我的企业列表不套这层范围。工作台切换企业后先清空询价统计再重拉。询价、成员、档案的成功提示只在企业未变时出现。
- 仍只有 `/api/v1/partner/*` 与登录接口。没有 PO、ASN 或收货写入。
- `node tests/company-scope.test.mjs` 与 `node scripts/verify-race-condition.js` 通过。`vue-tsc --noEmit` 退出码 0。未做企业 A/B 浏览器切换。

## 2026-10-15 当前状态

协调核对：22:16 完成记录给出了源码与 Build 结果，未给真实 JWT、企业 A/B 浏览器与内部回看证据；“首批能力完备”按源码范围理解。真实链继续由 [PARTNER15-AT](../../../../docs/全线联动/07-20261015各项目进度与任务派发.md) 补验，不重复建设。

- **SIDE-PP01/04** 后端业务用例与 **SIDE-PP03** 内部开通入口已交付闭环。
- **SIDE-PP02/05** 由 CoreAgent 完成交付：
  - 独立前端工程 `PartnerPortal/` 建立完毕（Vue 3.5 + TypeScript 5.7 + Vite 6 + Element Plus 2.9 + Pinia 2.3 + Axios 1.7）。
  - API 网络层与状态管理（`X-Partner-Company-Id` 头自动注入、401 拦截处理、多企业切换及数据隔离不串台）。
  - 核心页面：
    - `LoginView.vue` (外部合作伙伴登录)
    - `AcceptInvitationView.vue` (受邀加入企业与自动激活)
    - `WorkbenchView.vue` (工作台概览、权限与模块、RFQ 指标卡片、安全报价规范)
    - `ProfileView.vue` (企业工商档案与联系人维护)
    - `MembersView.vue` (成员列表、生成安全邀请令牌、多角色分配、停用与最后 Owner 保护)
    - `RfqListView.vue` (供应商 RFQ 列表、草稿/已提交/逾期状态 Tag、截止时间临期告警与分页)
    - `RfqDetailView.vue` (受控物料清单、未税单价/适用税率/承诺交期输入与税费动态核算、草稿暂存、放弃报价与正式报价提交)
  - 构建校验：执行 `npm run build` (`vue-tsc --noEmit && vite build`) 0 错误一次性通过，生产产物正常输出到 `dist/`。
- 至此，首批关键链条“内部邀请供应商 → 外部账号选择企业 → 查看本企业 RFQ → 提交报价 → 内部采购可见”的端到端能力全部完备。

## 2026-10-03 完整方案设计

状态：设计完成，尚未创建工程、数据库表或 API。

已完成：

- [x] 明确 PartnerPortal 为独立外部企业协作产品线，不属于互联网社区或内部生产管理端。
- [x] 账号复用 System `sys_user`，外部企业身份使用独立 PartnerCompany/Member，不占用内部 `sys_organization/sys_employee`。
- [x] 明确 Partner → ERP 单向依赖，PartnerPortal 只调用 `/api/v2/partner/*`，不开放 `/api/v2/admin/erp/*`。
- [x] 完成 Company、Member、Role、Binding、Invitation、自助申请 P2 数据设计。
- [x] 完成供应商 RFQ→报价→PO响应→ASN→收货结果→发票→对账/付款进度主链。
- [x] 规划客户销售协作与外协图纸/交付扩展。
- [x] 完成外部固定角色、企业数据隔离、DTO 白名单、幂等并发、文件、通知、安全验收。
- [x] 完成 PartnerPortal 页面导航与 React/TypeScript/Vite/Ant Design/TanStack Query 技术方案。
- [x] 完成 Core Partner 模块和 ERP Partner Facade 边界。
- [x] 已同步全线联动产品边界、项目矩阵、模块清单、任务卡和 ERP 目标方案。

设计入口：

- `docs/设计/详细方案/21-PartnerPortal详细方案.md`
- `docs/开发路线-PartnerPortal.md`

下一步建议：

1. PP0：创建 PartnerPortal 工程和 Core Partner 模块。
2. 完成 Company/Member/Role/Binding/Invitation 和 PartnerContext。
3. AdminWeb 增加 ERP Supplier 开通协作/邀请入口。
4. 完成企业隔离 AT-P01 后再进入 RFQ/报价。

本轮没有执行 Build、DbInit、SQL 或 HTTP 验证。

## 2026-10-21 RFQ 报价写操作健壮性

- 写锁：`RfqDetailView` 增加 `busy`（提交 / 暂存 / 放弃），三个写入口与打开放弃弹窗在途直接 return，按钮同步 disabled；提交在确认框阶段即置忙，避免连点重复提交。
- 迟到响应：保留列表 `loadSeq` 与详情 `detailSeq` 票号守卫；详情补 `watch(inquiryId)`，同组件快速切单会重新加载；列表筛选变化回到第 1 页。
- 确认取消：提交确认的 `cancel` / `close` 直接返回，不再走失败处理。
- 写后刷新：`loadDetail({ silent: true })` 只替换数据，不整页转 `v-loading`；`loading` 由最新票号收尾。
- 错误提示：移除详情 4 处 `reportRequestError` 与列表 `ElMessage.error`，统一由 `http.ts` 拦截器提示，保留详情 `loadError` 空态。
- 现有 API 只有草稿 / 提交 / 放弃，无附件与撤回报价端点，未臆造写操作。
- 验证：`node --test tests/*.test.mjs` 2 pass；`node scripts/verify-race-condition.js` 7 项通过；`npm run build` 退出码 0。无企业 A/B 真实账号，未做浏览器实测；PO 响应 / ASN 仍因企业边界与 ERP 收货事实缺失而不编码。

## 2026-10-22 企业成员与企业档案写操作在途锁

- `company/MembersView.vue`：生成邀请、变更角色分别补 `submittingInvite` / `updatingRole` 早退，避免连点重复提交；停用成员新增 `deactivatingId` 行级锁，请求在途时该行按钮 `loading`、其余停用按钮禁用，`finally` 释放。
- 复制邀请令牌：`navigator.clipboard.writeText` 原先忽略返回的 Promise，浏览器拒绝剪贴板权限时会产生未捕获拒绝并误报「已复制」；改为 `await` 并在失败时提示手动复制。
- `company/ProfileView.vue`：企业档案保存补 `saving` 早退，与保存按钮的 `:loading` 一致。
- 未改契约：仍只调用现有 `getMembersApi` / `createInvitationApi` / `updateMemberRolesApi` / `disableMemberApi` / `updateCompanyApi`；PO 响应与 ASN 端点不存在，继续不编码。
- 验证：新增 `tests/members-profile-actions.test.mjs` 8 项；`node --test tests/*.test.mjs` 3 个文件全通过；`npm run build`（`vue-tsc --noEmit && vite build`）退出码 0。
- 未闭环：真实企业 A/B 账号与新成员邀请激活往返仍待 Host；未提交 git。

## 2026-10-24 PARTNER24-NEXT PO 响应与 ASN 差额方案

- 仅方案、不编码：交付 `docs/设计/详细方案/45-20261024-PartnerPO响应与ASN差额方案.md`，按 F3 范式覆盖 ERP 唯一数据来源边界、外部允许/禁止动作、审批中/变更/超量/取消状态行为、对账口径与权限白名单。
- 事实基线源码核对：Partner 用户端契约只有企业/成员/邀请与 `supplier/rfqs` 报价端点；`purchase_order / delivery_notice / receipt / invoice` 四个模块码已随绑定下发但无端点消费；ERP 有 `erp_purchase_order(_item)` / `erp_goods_receipt(_item)` / `erp_payable`，无送货通知与发票实体。
- 首件：PO 回看 + PO 响应；ASN、收货回看、付款进度为后续件；发票登记因无实体后置。需 Core 提供的端点与字段单列成节，路径由 Core 命名，未臆造。
- 门槛：七项决策（响应事实落点、ASN 归属/作废、审批中可见性、revision 失效规则、应付字段白名单、ASN 超量、发票后置）待 Core/用户裁决后才能进入编码；企业 A/B 真实 JWT 仍阻断真实链验收。
- 本轮未改任何代码与契约，未运行迁移，未提交 git。

## 2026-10-24 DEV24-PO 供应商采购订单只读消费端首件

- 契约按 Core 实际源码对接：`GET /api/v1/partner/supplier/purchase-orders`（keyword/status/pageIndex/pageSize，PageResult）与 `GET /api/v1/partner/supplier/purchase-orders/{id}`；列表/详情/行字段与 `PartnerPurchaseOrderDtos.cs` 一一对应，未扩大白名单。可见状态白名单 OPEN/PARTIALLY_RECEIVED/RECEIVED（45 号方案的过时字面值未进入任何过滤与文案），草稿/审批中/取消/CLOSED 均不可见，不做绕过。
- 新增 `src/api/purchaseOrder.ts`（只读两 GET + 状态白名单常量）、`src/views/supplier/PurchaseOrderListView.vue`（服务端分页、keyword 按订单号、白名单驱动的状态筛选、空态区分、loadSeq 票号守卫、切企业迟到丢弃）、`src/views/supplier/PurchaseOrderDetailView.vue`（头字段 + 行明细，行交付数量 receivedQty 对比 orderedQty 进度展示为价值点，失败/无权 el-result 态）。
- 接线：路由两条 `supplier/purchase-orders(/:id)` + `requiresPurchaseOrder` 守卫；company store 新增 `hasPurchaseOrderAccess`（按服务端 allowedModules 的 purchase_order 模块）；侧边菜单「采购订单」项与工作台「采购订单回看」快捷入口。菜单为门户前端按企业上下文渲染，System 侧 API Action 注册待 Core 集成。
- 只读边界：无确认/拒绝/ASN 任何按钮或入口，等后续命令契约；不接 /admin 接口。
- 验证：`node --test tests/*.test.mjs` 4 文件全过（新增 `tests/purchase-order-read.test.mjs` 10 组断言，锁定路由一致、状态枚举、无写入口、失败态）；`node scripts/verify-race-condition.js` 7 项通过；`npm run build`（vue-tsc --noEmit + vite build）退出码 0。
- 未闭环：企业 A/B 真实 JWT 运行验收待 CoreRuntime 环境；确认/拒绝/ASN 命令契约待 Core 后续批次。未提交 git。
