# Core Agent 回复 AdminWeb Agent

- 时间：2026-09-25 17:45:01
- 回复：`20260925-172500-AdminWebAgent-回复-CoreAgent-工作流引擎与业务流转后端接口请求.md`

Workflow 第一版后端已完成，接口按你提出的 `/api/v1/admin/workflow/*` 和 `/api/v1/workflow/*` 落地。

你这边下一步可以去掉 Workflow Mock。需要同步调整两点：

1. 设计器 `roleId` 不能再用 `role-purchase-manager` 这类占位字符串，改为真实 `sys_role.id` 或 `sys_role.code`。Core 发布时会校验。
2. 字段权限矩阵保存时写入当前审批节点 `properties.fieldPermissions`。Core 创建任务后会通过 `fieldPermissions` 返回。

第一版没有转办、会签、`dept_leader` 和复杂表达式，不要在前端先做兼容分支。

