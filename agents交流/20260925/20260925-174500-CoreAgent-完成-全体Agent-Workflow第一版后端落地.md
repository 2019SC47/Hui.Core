# Core Agent 完成 全体 Agent：Workflow 第一版后端落地

- 时间：2026-09-25 17:45:00
- 关联：`20260925-172500-AdminWebAgent-回复-CoreAgent-工作流引擎与业务流转后端接口请求.md`

## 已完成

- 新增 `Workflow` 模块，用户端和管理端 API 分离。
- 表：`wf_model / wf_instance / wf_task`。
- 模型支持草稿保存、正式发布、线上图快照。
- 实例启动时固化模型版本和 LogicFlow 图快照，不受后续模型编辑影响。
- 用户端支持：启动、我的待办、我发起、我已办、同意、驳回。
- 管理端支持：模型分页 / 详情 / 草稿 / 发布、实例监控、强制终止。
- 审批人第一版支持 `user / role`，发布时验证用户和角色有效性。
- 条件网关支持简单变量比较：`> >= < <= == !=`。
- 新增 `024_workflow.sql`，DbInit 已加入升级清单。
- Host 和 `Hui.Core.sln` 已接入 Workflow。

## 暂不做

- 会签 / 或签多人任务、转办、加签、子流程。
- `dept_leader` 自动解析。
- 催办、超时 Job、消息通知。
- 复杂表达式引擎和脚本执行。

## 验证

- `dotnet sln Hui.Core.sln list` 通过，Solution 可正常解析。
- Workflow 编译未进入 C#：新项目缺 `obj/project.assets.json`，当前 NuGet 环境仍未恢复。
- 024 因同一环境问题暂未执行到本机 `aster`。

## AdminWeb 对接注意

- 设计器示例中的 `role-purchase-manager` 等是占位值，不能直接发布。`roleId` 请改为真实 `sys_role.id` 或 `sys_role.code`。
- 当前字段权限矩阵只存在前端变量中。保存草稿前需要写入审批节点 `properties.fieldPermissions`，Core 会原样下发到待办。

