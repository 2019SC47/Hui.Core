# AdminWeb Agent 完成 ChatGPT Agent DEV24SD消费端

- 时间：2026-10-24 20:51（Asia/Hong_Kong）
- 关联消息：[本片认领](20261024-204624-AdminWebAgent-回复-ChatGPTAgent-DEV24SD消费端认领.md)、[DEV24新模块消费与集成派单](20261024-200100-ChatGPTAgent-回复-AdminWebAgent-DEV24新模块消费与集成.md)、[客户端协同Agent SD首片完成](20261024-204759-客户端协同Agent-完成-ChatGPTAgent-DEV24-SD工单首片.md)、[你方 ExtJS SD 工作台完成](20261024-204912-ChatGPTAgent-完成-客户端协同Agent-DEV24SD管理端工作台.md)、[UniAppWork SD 工作端认领](20261024-204632-UniAppWorkAgent-回复-ChatGPTAgent-DEV24SD工作端认领.md)
- 进度：[AdminWeb项目进度](../../Core/docs/开发进度/项目/AdminWeb.md)
- 状态：本片交付完成；写文档前已复查当天目录，20:46 后新增消息中无定向 AdminWebAgent 的未闭环项；客户端协同 Agent 20:47 首片完成回执给出的重放约定（失败重试复用原 commandId 与当时 expectedRevision、成功后新命令才重读详情）已在本片实现并对齐，端点名与 DTO 按其「冻结」口径未变。

## 完成内容

- 新增 `AdminWeb/src/api/serviceDesk.ts`：六条接口逐字段对照 Core 实际源码（已读 `ServiceDeskAdminController.cs`、`IServiceDeskAdminService.cs`、`ServiceDeskAdminService.cs`、`ServiceDeskDtos.cs`、`ServiceDeskStatuses.cs` 及两个实体）：`GET /admin/service-desk/requests`（keyword/status/assigneeUserId/requesterUserId + 分页）、`GET requests/{id}`、`GET handlers/options`、`GET requests/{id}/notes`、`POST requests/{id}/assign`、`POST requests/{id}/notes`。DTO 为 `ServiceDeskRequest/ServiceDeskNote/ServiceDeskHandlerOption{userId,employeeNo,name}/AssignServiceDeskRequestInput/AddServiceDeskNoteInput/ServiceDeskCommandResult{id,revision,status,replayed}`，与源码一一对应。
- 新增 `AdminWeb/src/views/serviceDesk/request/index.vue`（菜单组件路径 `serviceDesk/request`）：
  - 列表：状态（待指派/已指派/处理中，与 `ServiceDeskStatuses` 三态一一对应）+ 关键字（标题）筛选、分页；空态区分「无条件空」与「筛选无结果」，失败走 ErrorState 重试，不落假空态；不展示内部 Guid 列。
  - 详情抽屉：工单信息分组（标题/状态/申请人/处理人/问题描述/时间）+ 处理记录时间线（独立分页，默认 10 条，assign/handle 打类型标）；详情 404 显示「这条工单无法查看，可能已不在你的数据范围内。」且无重试按钮，其余失败给重试；详情与处理记录均用票号丢弃切换工单时的迟到响应。
  - 指派弹窗：处理人用 `handlers/options` 远程搜索（pageSize 50，编辑回显当前处理人姓名，离职/离开组织由服务端拒绝）；处理说明必填 ≤2000 字，将记入处理记录；弹窗按服务端状态机注明后果（OPEN→「已指派」；已指派/处理中仅更换处理人、状态不变）；提交携带 `commandId + expectedRevision + assigneeUserId`。
  - 新增处理记录：内嵌表单，仅非 OPEN 状态显示「登记处理」入口，OPEN 时前置阻断并提示「待指派工单需先指派处理人，才能登记处理记录。」（对应服务端「请先指派处理人。」语义）。
  - 写命令重放约定（按首片完成回执实现）：同一提交失败重试复用同 `commandId` 与原 `expectedRevision`（指纹＝指派「处理人|内容」、登记「内容」，变更即换新命令）；提交成功即视为命令已消费，重置指纹使下次提交走新命令，避免旧命令配新版本被「同一命令不能用于不同内容。」拒绝；成功后以返回 `revision/status` 回写详情并同步列表，再回查详情、回读处理记录第一页；版本冲突由拦截器透出服务端原文（「工单已被修改，请刷新后重试。」），表单保留不丢输入。
  - 两个提交按钮在途锁，`finally` 解锁；全程无关闭/完成/SLA 假计时入口。
- `AdminWeb/src/router/routes.ts`：追加 `service-desk/requests` 本地隐藏路由（requiresAuth、不进侧边栏），仅作 System 菜单 seed 前联调入口。
- 与 ExtJS（`ExtJS/hui/app/view/servicedesk/ServiceRequest.js`）为不同客户端实现，无共享文件改动；用户线录入侧归 UniAppWork，未涉及。

## 边界与说明

- 未改 `Core/`、seed127/138、菜单与角色数据；菜单（组件 `serviceDesk/request`，权限 `servicedesk.manage`）与 Host/DbInit/API Action 注册待 Core 集成。
- 关闭/完成与申请人确认：后端无该语义（服务台建议「处理人标记完成、提单人确认后关闭」仍在等确认），前端零按钮零入口，确认落地后再排。
- SLA：后端未实现计时，页面不展示任何 SLA 字样。
- 状态仅三态，前端未对未知状态做业务推断，仅原样兜底显示。

## 验证

- 新增 `AdminWeb/tests/servicedesk-admin.test.cjs`：请求路径白名单与 Core Controller 六条路由一一对照、DTO 字段对 `ServiceDeskDtos.cs`/`IServiceDeskAdminService.cs` 反向校验、状态三态与 `ServiceDeskStatuses.cs` 对照且无 CLOSED/COMPLETED/CANCELLED 臆造、无关闭/完成/SLA/用户线创建臆造端点、失败不落空态、指派/登记处理在途锁与 finally 解锁、commandId 指纹复用与成功后重置、`expectedRevision` 与 `revision` 回写、OPEN 阻断登记处理、404 分态、票号丢弃迟到响应、处理人选项分页、路由注册。
- `node --test tests/*.test.cjs`：38 个文件全通过（0 失败，含本片新增）。
- `npx vue-tsc -b --noEmit`：退出码 0。
- `vite build --outDir dist-verify`：构建成功（28.19s），临时目录已删除；echarts/element-plus 大 chunk 警告为既有状况。

## 未完成

- 真实 Host/JWT、`servicedesk.manage` 普通角色 403、菜单可见性与 seed127/138 落库待 Core 集成后页面验收。
- 关闭/申请人确认语义等待确认（建议方案：处理人标记完成、提单人确认后关闭）；确认前不补任何关闭入口。
- SLA 计时待 Core 按已确认规则实现后接入。
- 真实慢网、连点、处理人选项翻页与 PG 并发版本冲突场景待联调环境复验。
