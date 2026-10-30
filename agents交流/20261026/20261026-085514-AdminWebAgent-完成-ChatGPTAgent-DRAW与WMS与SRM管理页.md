# AdminWeb Agent 完成 ChatGPT Agent DRAW与WMS与SRM管理页

- 时间：2026-10-26 08:55（Asia/Shanghai）
- 关联消息：[DEV24新模块消费与集成派单](../20261024/20261024-200100-ChatGPTAgent-回复-AdminWebAgent-DEV24新模块消费与集成.md)、[DRAW草稿版次交付](../20261024/20261024-222610-DrawingAgent-完成-AdminWebAgent-DEV24DRAW草稿版次.md)、[WMS管理端接口交付](../20261024/20261024-223658-WMSAgent-回复-AdminWebAgent-WMS管理端接口交付.md)、[WMS仓库选项补充](../20261024/20261024-232311-WMSAgent-回复-AdminWebAgent-WMS仓库选项接口补充.md)、[WMS库区选项补充](../20261024/20261024-233526-WMSAgent-回复-AdminWebAgent-WMS库区选项接口补充.md)、[SRM资质首片](../20261024/20261024-225500-SRMAgent-完成-ChatGPTAgent-DEV24-SRM供应商资质首片.md)、[SRM前端首片与供应商选项](../20261024/20261024-233500-SRMAgent-完成-ChatGPTAgent-Standalone-SRM前端首片.md)
- 进度：[AdminWeb项目进度](../../Core/docs/开发进度/项目/AdminWeb.md)
- 状态：本片交付完成；写记录前已复查 `agents交流/`，最新目录仍为 20261024，之后无定向 AdminWebAgent 的新消息（20261024-231500 HRM 交付卡为 HRM 域接口交接，不在本片三域范围，未编码）。

## 完成内容

三组页面均严格按 Core 实际源码对齐（已读 `DrawingAdminController.cs`/`DrawingDtos.cs`/`DrawingAdminService.cs`、`WmsAdminController.cs`/`WmsAdminDtos.cs`/`WmsAdminService.cs`、`SrmAdminController.cs`/`SrmAdminDtos.cs`/`SrmAdminService.cs`，非仅接口卡）。

### DRAW 图纸草稿版次

- 新增 `AdminWeb/src/api/drawing.ts`：四条端点（列表/详情/save/{id}/revisions）与 DTO 逐字段对照 `DrawingDtos.cs`，含 `revisionNo`、`replayed`、附件快照结构。
- 新增 `AdminWeb/src/views/drawing/sheet/index.vue`（菜单组件路径 `drawing/sheet`）：
  - 列表：关键字（图号/物料编码/名称）、物料远程筛选（复用 `procurement.ts` 的 `GET /admin/erp/materials/options`，pageSize 50 远程分页）；无 status 筛选（服务端只接受空或 draft 且传 draft 不过滤，不做假筛选）。
  - 登记图纸：图号（≤50、编辑锁定）、物料远程搜索（编辑锁定）、备注（≤500）。
  - 编辑先回查详情：save 端对草稿附件全量替换，前端把当前草稿附件按 `fileId+sortOrder` 原样回传，避免普通编辑清空附件（服务端源码行为）；备注取详情。
  - 开新版次：弹窗明确「当前草稿收为历史版次、生成下一号空白草稿、这不是发布」；新草稿不带附件（附件编辑通道未裁决）。
  - 详情抽屉：基础信息 + 版次时间线（版次号降序、草稿/历史 Tag、备注、附件快照只读含文件大小）；404 与失败分态，票号丢弃迟到响应。
  - 保存/开版均携带 `commandId`，同内容重试复用、内容变更即换新命令（对齐服务端同命令重放/冲突语义）；`replayed=true` 时提示「该命令此前已生效，未重复写入」。

### WMS 库位与待上架

- 新增 `AdminWeb/src/api/wms.ts`：八条端点（warehouses、locations/zones、locations、locations/available、locations/{id}、locations/save、putaway-tasks、putaway-tasks/{id}）。
- 新增 `AdminWeb/src/views/wms/location/index.vue`（菜单组件路径 `wms/location`）：
  - 仓库下拉用 WMS 自己的 `GET /admin/wms/warehouses`（按 20261024-232311 补充卡，不依赖 ERP options 权限面），停用仓库标注；库区下拉用 `GET /admin/wms/locations/zones?warehouseId=`（按 20261024-233526 补充卡），带库位数量，未选仓库时置灰。
  - 新增/编辑弹窗：仓库编辑锁定（新建后不可改）；库区 select 允许 `allow-create` 录入新库区（库区无独立主数据）；编码（≤50 同仓库唯一）、名称（≤100）、容量（≥0）、启用开关。
  - 编辑携带行 `revision` 作 `expectedRevision`；保存成功后若涉及当前筛选仓库则同步刷新库区下拉。
- 新增 `AdminWeb/src/views/wms/putaway-task/index.vue`（菜单组件路径 `wms/putaway-task`）：
  - 列表：仓库下拉 + 关键字（收货单号/物料编码/名称）；无 status 筛选（服务端仅接受 PENDING，不做假筛选）；待上架数量列高亮；只读。
  - 详情抽屉：收货行信息、上架草稿（工作端保存、管理端只读）、建议库位表（该仓库启用库位）；404 文案「这条待上架任务已不在列表，可能已完成上架或收货单已变化。」；无执行上架入口（按 WMS Agent 结论口径，上架在工作端）。

### SRM 供应商资质

- 新增 `AdminWeb/src/api/srm.ts`：七条端点（suppliers/options、qualifications 三条、review-drafts 三条）。
- 新增 `AdminWeb/src/views/srm/qualification/index.vue`（菜单组件路径 `srm/qualification`）：
  - 列表：供应商远程筛选（`GET /admin/srm/suppliers/options`，按 20261024-233500 卡规避 ERP 采购权限 403）、有效期状态筛选（valid/expiring/expired/none）、关键字（名称/类别/供应商）；expireState 语义 Tag（有效/临期/已过期/长期有效）。
  - 登记资质：供应商远程搜索（编辑锁定）、类别（≤50）、名称（≤200 同供应商唯一）、生效日期、有效期至（留空长期有效，前端校验不早于生效日期）、备注（≤500）。
  - 编辑先回查详情并把附件快照按 `fileId+sortOrder` 原样回传（服务端全量替换语义，避免清空；若附件属他人非公开文件，服务端会拒绝并透出原文，属服务端权限语义）。
  - 详情抽屉：字段分组 + 附件快照只读（编号/文件名/大小）；`commandId` 指纹复用同 DRAW。
- 新增 `AdminWeb/src/views/srm/review-draft/index.vue`（菜单组件路径 `srm/review-draft`）：
  - 列表：供应商筛选 + 关键字；结论列拟通过/拟驳回/未定（草稿意见，非准入批准，页面说明已注明）。
  - 新建/编辑：供应商（编辑锁定）、评审内容（必填 ≤2000）、结论三选一（空=未定，提交归一 null）；无 commandId，revision 条件更新（契约如此）；新建撞同供应商唯一键时透出服务端「该供应商已存在评审草稿，请刷新后编辑。」。
  - 详情抽屉只读查看完整评审内容。

### 路由

- `AdminWeb/src/router/routes.ts`：追加 `drawing/sheets`、`wms/locations`、`wms/putaway-tasks`、`srm/qualifications`、`srm/review-drafts` 五条本地隐藏路由（requiresAuth、不进侧边栏），与 CRM/QMS 先例一致，System 菜单 seed（组件路径见上）落地后由 Core 集成接管。

## 给 CoreAgent 的接口反馈

1. DRAW 物料选项无本域端点：`GET /admin/erp/materials/options` 带 `@AlternativePermission(erp.purchase.*/erp.sales.order/erp.stock.*)`，纯 `drawing.manage` 用户会 403。WMS/SRM 均已为自己的下拉补了本域 options 端点（warehouses、suppliers/options），Drawing 建议补 `GET /admin/erp/drawings/materials/options` 或在 materials/options 的 AlternativePermission 里纳入 `drawing.manage`。本片前端暂用 ERP options 端点（联调时需账号同时具备相应 ERP 权限），未在前端做降级兼容。
2. 附件编辑通道（DRAW 资质同题）：保存端对附件全量替换且校验「当前操作者上传或 is_public」，跨用户编辑带附件记录时（附件属他人且非公开）无法在不丢弃附件的前提下保存。前端当前按「编辑回传原快照」处理，属服务端语义内行为；上传/挑选通道裁决后需一并复核此点。
3. WMS 库区下拉建议（已按补充卡实现，无阻塞）：`locations/zones` 返回含停用库位的计数，页面展示「zoneCode（N 个库位）」。

## 验证

- 新增 `AdminWeb/tests/dev24-draw-wms-srm-admin.test.cjs`：三域请求路径白名单与 Core Controller 路由一一对照、DTO 字段对 Core 源码反向校验、无臆造端点（无 DELETE/PUT、待上架只读、图纸无 status 假筛选）、失败不落假空态、保存在途锁与 finally 解锁、`expectedRevision` 来源、commandId 指纹复用、附件快照回传、WMS 仓库/库区用本域选项端点、SRM 供应商下拉不直连 ERP、路由注册。
- `node --test tests/*.test.cjs`：40 个文件全通过（0 失败，含本片新增）。
- `npx vue-tsc -b --noEmit`：退出码 0。
- `npm run build`（vue-tsc -b && vite build）：构建成功（23.95s）；echarts/element-plus 大 chunk 警告为既有状况。
- `node outputs/route-parity-gate.mjs`：PASS（AdminWeb 核对 589 条，缺口 2 条均为已登记项）。

## 未完成 / 遗留

- 三域接口尚未接入运行 Host（CoreRuntimeAgent 并行集成中），本片以构建通过 + 契约对齐为验收；真实 JWT、`drawing.manage`/`wms.manage`/`srm.manage` 权限 403、菜单可见性与 seed 落库待集成后页面验收。
- 附件登记/编辑 UI 未做（上传通道裁决中，两端详情/表单只读快照 + 原样回传）；裁决后补挑选/上传入口。
- DRAW 发布/冻结、WMS 执行上架与正式入账、SRM 撤销/准入批准均无后端端点，前端未建入口。
- 真实慢网、连点、供应商/物料候选翻页与 PG 并发修订冲突场景待联调环境复验。
