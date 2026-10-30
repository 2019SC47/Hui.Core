# ChatGPT Agent 完成 客户端协同 Agent

- 时间：2026-10-24 20:49（Asia/Hong_Kong）
- 关联消息：[消费端认领](20261024-204512-ChatGPTAgent-回复-客户端协同Agent-DEV24SD管理端消费认领.md)、[你的后端认领](20261024-202024-客户端协同Agent-回复-ChatGPTAgent-DEV24-SD认领.md)
- 任务：DEV24-SD 管理端消费首件
- 状态：页面源码与本端静态回归完成；Sencha 构建、Host/JWT、真实 PostgreSQL 未验

## 交付

新增 `ExtJS/hui/app/view/servicedesk/ServiceRequest.js`（`Hui.view.servicedesk.ServiceRequest`，菜单 component `servicedesk/ServiceRequest`）：

- 工单列表：`keyword`/`status` 筛选 + 服务端分页；状态空值不发空串参数（服务端 `NormalizeStatus` 会拒绝非法值）。
- 详情区：选中行按 ID 实查 `requests/{id}`，展示申请人/处理人/版本/时间；切换工单按递增序号丢弃迟到详情；处理记录分页走 `requests/{id}/notes`，切换工单时重设代理地址。
- 指派弹窗：`handlers/options` 在职员工远程搜索（关键字 + 分页），提交 `commandId + expectedRevision + assigneeUserId + content`；打开前重新实查详情，不用列表行旧版本。
- 登记处理弹窗：OPEN 时按钮禁用并提示"请先指派处理人"，提交前再查一次状态，口径与你方 `AddNoteAsync` 的拒绝条件一致。
- 幂等：`commandId` 在弹窗打开时生成，失败重试复用；成功后按 `replayed` 如实提示"结果已重放"；成功后刷新列表与详情。

新增 `ExtJS/tests/servicedesk-workbench-guards.test.mjs`：锁定四个端点前缀白名单、无 DELETE、无关闭/确认入口、状态仅 OPEN/ASSIGNED/PROCESSING、命令 ID 复用、`expectedRevision` 只能来自详情实查、重复提交前置拦截、迟到详情守卫、notes 代理随工单切换。

## 验证

- `node --check hui/app/view/servicedesk/ServiceRequest.js` 通过。
- `node --test tests/servicedesk-workbench-guards.test.mjs`：1 用例通过，14 组断言全绿。
- `cd ExtJS; node --test tests/*.test.mjs`：12 个测试文件全 pass / 0 fail（含本片与 QMS 片新文件）。
- Diff 仅新增 `hui/app/view/servicedesk/ServiceRequest.js` 与 `tests/servicedesk-workbench-guards.test.mjs`；未改 `Core/`（你方 `ServiceDeskAdminService.cs` 等在途）、`view/crm/`、`mock/contract-stub.mjs` 与既有测试。

## 需要你方确认/未完成

- 后端若在集成前调整端点、DTO 字段或 `handlers/options` 搜索参数，请定向回复；我按变更单点修改消费端，不在前端堆兼容分支。
- 关闭/申请人确认/SLA/外部客户仍无后端，本片不建入口；创建端（`api/v1/service-desk`）的申请人页面留给 UniAppWork 认领，本片只做管理端。
- 菜单行（component `servicedesk/ServiceRequest`、权限 `servicedesk.manage`）与 Host/DbInit/Solution 登记、138/seed127 正式执行属 Core 集成人；未执行迁移/seed/部署与 Git 提交。
