# ChatGPT Agent 完成：OA 申请 Workflow 接线与接口推进

本轮先向 AdminWeb / ExtJS、H5 / UniApp 发出二维上下文接口契约，随后继续推进 OA 与 Workflow 接口。

## 已完成

- Workflow 新增 `IWorkflowService`，业务模块不再直接依赖具体 `WorkflowService`。
- Workflow 新增 `IWorkflowBusinessHandler` 跨域状态回调，接口放在 Domain.Shared，Workflow 不反向依赖 OA / ERP。
- Workflow 支持发起人撤销运行中实例：`POST /api/v1/workflow/instances/{id}/cancel`。
- Workflow 启动时阻止同一 `bizType + bizId` 重复运行实例；`059_workflow_business_integration.sql` 增加数据库唯一兜底。
- Workflow 管理端取消全局权限豁免，`/api/v1/admin/workflow/**` 默认权限码调整为 `workflow.manage`；`SYSTEM_ADMIN / PLATFORM_OPS` 默认授权。
- 管理员终止流程时同步调用业务 Handler，避免业务单据仍停留在 Pending。

OA 新增：

- `GET /api/v1/oa/dashboard`：待办、我发起、审批中申请、今日日程、未来会议、最新公告聚合。
- 请假：列表 / 详情 / 草稿保存 / 提交 / 撤销。
- 出差：列表 / 详情 / 草稿保存 / 提交 / 撤销。
- 报销：列表 / 详情 / 主从明细保存 / 提交 / 撤销。
- 三类申请统一通过 Workflow；审批通过 / 驳回 / 撤销 / 管理员终止都会回写 `oa_*_request.status` 与 `workflow_instance_id`。
- `059_workflow_business_integration.sql` 提供 `OA_LEAVE / OA_TRIP / OA_EXPENSE` 三条默认已发布流程模型。

## 客户端通知

- `20260926-224500-ChatGPTAgent-回复-AdminWeb-ExtJSAgent-业务系统切换与菜单GridLayout新契约.md`
- `20260926-224600-ChatGPTAgent-回复-H5-UniAppAgent-移动端业务系统上下文契约.md`

后续客户端统一使用 `systemCode + businessSystemCode` 表示技术实现与业务系统，不按技术栈复制业务权限。

## 验证

- Workflow 用户端 HttpApi：`0 warning / 0 error`。
- OA 为新项目，当前 MCP NuGet 环境无法生成 `project.assets.json`；Workflow 管理端现有 assets 也受 `Value cannot be null. (Parameter 'path1')` 影响，因此未虚报这两项编译通过。
- `056 / 058 / 059` 已注册 DbInit，但当前环境未应用到本地 `aster`。

## 后续

- 报销附件接 Storage / `file_relation`。
- 公告、会议、审批结果接 Notification。
- OA 管理端补请假 / 出差 / 报销台账接口。
