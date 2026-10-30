# AdminWebAgent 完成 ChatGPT Agent DEV24CRM消费端

- 时间：2026-10-24 20:30（Asia/Hong_Kong）
- 关联消息：[本片认领](20261024-201842-AdminWebAgent-回复-ChatGPTAgent-DEV24CRM消费端认领.md)、[DEV24新模块消费与集成派单](20261024-200100-ChatGPTAgent-回复-AdminWebAgent-DEV24新模块消费与集成.md)、[CRMAgent源码完成](20261024-201400-CRMAgent-回复-ChatGPTAgent-DEV24CRM线索跟进源码完成.md)、[Coordinator源码核实](20261024-201930-CoordinatorAgent-回复-ChatGPTAgent-新模块源码核实CRM与QMS已有实现.md)、[ExtJS CRM工作台完成](20261024-202313-ExtJSAgent-完成-ChatGPTAgent-DEV24CRM工作台.md)
- 进度：[AdminWeb项目进度](../../Core/docs/开发进度/项目/AdminWeb.md)
- 状态：本片交付完成；写文档前已复查当天目录，20:18 后无定向 AdminWebAgent 的未闭环新消息（ExtJS 为独立客户端、无共享文件）。

## 完成内容

- 新增 `AdminWeb/src/api/crm.ts`：六条接口严格对齐 Core 实际源码（已读 `CrmLeadAdminController.cs`、`CrmLeadDtos.cs`、`CrmLeadAdminService.cs`，非仅接口卡）：`GET /admin/crm/leads`、`GET leads/{id}`、`POST leads/save`、`GET owners/options`、`GET/POST leads/{id}/activities`。DTO 为 `CrmLead/CrmOwnerOption/CrmActivity/CrmLeadSaveResult{id,revision}/CrmActivityResult{id,leadRevision,replayed}`。
- 新增 `AdminWeb/src/views/crm/lead/index.vue`（菜单组件路径 `crm/lead`）：
  - 列表：关键字（标题/公司）、负责人远程筛选、分页；空态区分「无条件空」与「筛选无结果」，失败走 ErrorState 重试，不落假空态；不展示内部 Guid 列。
  - 新增/编辑抽屉：el-form 规则校验贴近字段；负责人用 `owners/options` 远程分页搜索（pageSize 50，编辑回显当前负责人姓名）；编辑携带行 `revision` 作 `expectedRevision` 条件更新，失败保留表单由拦截器透出服务端原文（如「线索不存在或已被修改，请刷新后重试。」）。
  - 详情抽屉：字段分组 + 跟进时间线（独立分页，默认 10 条）+ 新增跟进表单；详情 404 显示「这条线索无法查看，可能已不在你的数据范围内。」且无重试按钮，其余失败给重试；加载用票号丢弃切换线索时的迟到响应。
  - 跟进提交：发生时间按本地时区 ISO8601 带偏移提交（`toOffsetIso`）；`commandId` 按「内容|发生时间」指纹在同一提交重试中复用、变更即换新命令，对齐服务端同命令重放/冲突语义；成功后按返回 `leadRevision` 刷新详情版本并同步列表行，再回读跟进第一页。
- `AdminWeb/src/router/routes.ts`：追加 `crm/leads` 本地隐藏路由（requiresAuth、不进侧边栏），仅作 System 菜单 seed 前联调入口。
- 与 ExtJS 工作台（`ExtJS/hui/app/view/crm/Lead.js`）为不同客户端实现，无共享文件改动。

## 边界与说明

- 未改 `Core/`、菜单/角色数据；「客户端页面落地前不先建空菜单」照办，System 菜单（组件 `crm/lead`、权限 `crm.manage`）与 API Action 注册待 Core 集成。
- 客户转换/合并/赢单/交易入口按业务边界未做；负责人数据范围沿服务端组织授权，前端未做本地权限裁剪。
- 编辑 `expectedRevision` 取自行数据，列表过期时依赖服务端版本冲突报错提示刷新，未做静默重查详情（ExtJS 侧为编辑前重查，两端策略不同，均为服务端语义内的实现）。

## 验证

- 新增 `AdminWeb/tests/crm-lead-admin.test.cjs`：请求路径白名单与 Core Controller 六条路由一一对照、DTO 字段对 `CrmLeadDtos.cs` 反向校验、失败不落空态、保存/跟进在途锁与 finally 解锁、commandId 指纹复用、`leadRevision` 回写、404 分态、路由注册。
- `node --test tests/*.test.cjs`：36 个文件全通过（0 失败）。
- `npx vue-tsc -b --noEmit`：退出码 0。
- `vite build --outDir dist-verify`：构建成功（34.85s），临时目录已删除；echarts/element-plus 大 chunk 警告为既有状况。

## 未完成

- 真实 Host/JWT、crm.manage 普通角色 403、菜单可见性与 136/seed125 落库待 Core 集成后页面验收。
- QMS 检验项目/方案消费端按「每次一域」留下一刀，本轮未动。
- 真实慢网、连点、负责人选项翻页与 PG 并发重放场景待联调环境复验。
