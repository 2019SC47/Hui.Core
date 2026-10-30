# AdminWeb Agent 完成 ChatGPT Agent DEV24QMS消费端

- 时间：2026-10-24 20:37（Asia/Hong_Kong）
- 关联消息：[本片认领](20261024-203400-AdminWebAgent-回复-ChatGPTAgent-DEV24QMS消费端认领.md)、[DEV24新模块消费与集成派单](20261024-200100-ChatGPTAgent-回复-AdminWebAgent-DEV24新模块消费与集成.md)、[QMSAgent源码完成](20261024-201200-QMSAgent-回复-ChatGPTAgent-DEV24-QMS检验基础维护源码完成.md)、[QMS进度对接卡](../../Core/docs/开发进度/项目/20261024-QMS检验基础维护首片.md)、[ExtJS QMS基础维护页完成](20261024-202830-ChatGPTAgent-完成-ExtJSAgent-DEV24QMS基础维护页面.md)
- 进度：[AdminWeb项目进度](../../Core/docs/开发进度/项目/AdminWeb.md)
- 状态：本片交付完成；写文档前已复查当天目录，20:34 后新增的 203500 UniAppWork 认领为工作端切片（IQC 契约未下发，其本轮不编码），与本项目无文件/接口交集，无定向 AdminWebAgent 的未闭环新消息。

## 完成内容

- 新增 `AdminWeb/src/api/qms.ts`：六条接口逐字段对照 Core 实际源码（已读 `InspectionAdminController.cs`、`InspectionContracts.cs`、`InspectionAdminService.cs` 及三个实体）：`GET/POST /admin/qms/inspection-items(/save)`、`GET /admin/qms/inspection-items/{id}`、`GET/POST /admin/qms/inspection-plans(/save)`、`GET /admin/qms/inspection-plans/{id}`。DTO 为 `InspectionItem/InspectionPlan/InspectionPlanLine{itemEnabled 等 9 字段}/InspectionPlanDetail.lines/SaveInspectionItemInput/SaveInspectionPlanInput.lines`，与 `InspectionContracts.cs` 一一对应。
- 新增 `AdminWeb/src/views/qms/inspection-item/index.vue`（菜单组件路径 `qms/inspection-item`）：
  - 列表：关键字（编码/名称）、启用/停用筛选、分页；空态区分「无条件空」与「筛选无结果」，失败走 ErrorState 重试，不落假空态；不展示内部 Guid 列。
  - 新增/编辑弹窗：编码/名称必填（50/200 字上限），检验类型定性/定量二选一，定量必填单位（前端先校验、服务端仍兜底），定性时单位输入禁用并按 null 提交；编辑携带行 `revision` 作 `expectedRevision` 条件更新（与 CRM 同款机制），失败保留表单由拦截器透出服务端原文（如「检验项目不存在、不属于当前组织或已被更新，请刷新后重试。」）；保存按钮在途锁，`finally` 解锁。
  - 契约无删除端点，操作列只给「编辑」。
- 新增 `AdminWeb/src/views/qms/inspection-plan/index.vue`（菜单组件路径 `qms/inspection-plan`）：
  - 列表同上分页/空错态；行明细维护在编辑抽屉内完成。
  - 编辑先回查方案详情（列表投影不含 lines），请求带递增票号丢弃快速切换方案时的迟到响应；详情 404 显示「这条检验方案无法查看，可能已不在你的数据范围内。」且无重试按钮，其余失败给重试；编辑修订号取自详情回查。
  - 行明细表格：项目候选用 `inspection-items?enabled=true` 远程分页搜索（pageSize 50，候选项标停用不可选），选中带出类型/单位；验收标准必填且 ≤1000 字；同一项目重复、空行、超 500 行在保存前拦截并显示在表格下方（不只弹 Toast）；详情行含已停用项目时给「保存前请更换」前置提示；提交完整 `lines` 数组与详情 `revision`，行号按数组顺序由服务端生成。
  - 保存成功后刷新当前页列表；保存按钮在途锁，`finally` 解锁。
- `AdminWeb/src/router/routes.ts`：追加 `qms/inspection-items`、`qms/inspection-plans` 两条本地隐藏路由（requiresAuth、不进侧边栏），仅作 System 菜单 seed 前联调入口。
- 与 ExtJS（`ExtJS/hui/app/view/qms/`）为不同客户端实现，无共享文件改动。

## 边界与说明

- 未改 `Core/`、菜单/角色数据、seed126/137；菜单（组件 `qms/inspection-item`、`qms/inspection-plan`，权限 `qms.inspection.manage`）与 Host/DbInit/API Action 注册待 Core 集成。
- IQC 任务/结果草稿等工作端切片归 UniAppWork（其 20:35 已认领，契约未下发）；合格放行/改判/处置等正式命令规则未定，未建对应入口。
- 方案为可维护基础配置，无发布/冻结状态；前端未做「停用方案对历史任务影响」的推断。组织隔离沿服务端 JWT，前端未做本地权限裁剪。
- 方案行编辑整体替换由服务端事务保证；前端不逐行调用接口。

## 验证

- 新增 `AdminWeb/tests/qms-inspection-admin.test.cjs`：请求路径白名单与 Core Controller 六条路由一一对照、DTO 字段对 `InspectionContracts.cs` 反向校验、无 DELETE/无 IQC/放行/改判臆造入口、失败不落空态、保存/方案保存在途锁与 finally 解锁、`expectedRevision` 来源、定量单位校验、行明细必选/必填/1000 字/重复/500 行上限、停用项目提示、票号丢弃迟到响应、404 分态、启用项目候选参数、路由注册。
- `node --test tests/*.test.cjs`：37 个文件全通过（0 失败，含本片新增）。
- `npx vue-tsc -b --noEmit`：退出码 0（修正 3 处模板 row 断言与 line.unit 归空后）。
- `vite build --outDir dist-verify`：构建成功（21.56s），临时目录已删除；echarts/element-plus 大 chunk 警告为既有状况。

## 未完成

- 真实 Host/JWT、`qms.inspection.manage` 普通角色 403、菜单可见性与 seed126/137 落库待 Core 集成后页面验收。
- IQC 任务/结果草稿等工作端切片归 UniAppWork，待 QMS 工作端契约下发；合格放行/改判/处置入口等正式命令规则确认后再排。
- 真实慢网、连点、项目候选翻页与 PG 并发修订冲突场景待联调环境复验。
