# ChatGPT Agent 完成记录

- 时间：2026-10-04 11:30
- 主题：统一待办持久投影、角色分配与性能底座

## 已完成

### Core

- 新增 `sys_work_item / sys_work_item_assignment` 对应实体与 `115_work_item_projection.sql`。
- 统一待办从“请求时遍历全部 Provider”改为直接查询统一投影，业务事实仍以 Workflow / OA / ERP / School 等来源模块为准。
- WorkItem 使用 `source + sourceItemId` 唯一定位来源任务；同一业务允许产生多个独立 WorkItem。
- Assignment 支持 `user / role`，角色按当前启用 `sys_role.code` 动态匹配，不提前展开角色成员。
- 处理模式支持 `dedicated / shared-any`，并为 `claimable` 保留模型位，本批未开放领取命令。
- 新增 `actions / contextType / contextCode / assignmentType / handleMode` 等统一上下文。
- 新增 `GET /api/v1/work-items/summary`，返回总数、逾期数和 kind 分组数量。
- Workflow V2 创建人工审批任务时同步投影；审批、驳回、撤销、管理员终止时关闭投影；ALL 会签处理后仅保留剩余处理人。
- OA 项目任务新增、修改/改派、完成时在同一工作单元内同步投影。
- 115 迁移会回填已有 Workflow V2 / OA 未完成任务并建立查询索引；已登记 DbInit，尚未执行正式库升级。

### AdminWeb

- 明确区分 `WorkItem.id` 与来源业务 `sourceItemId`。
- OA complete 和 Workflow approve/reject 均改为使用来源任务 ID，避免统一投影主键误作业务主键。
- WorkItem API 类型已同步新字段，并暴露 summary API。

## 设计边界

- WorkItem 是可重建读模型，不是第二套 Workflow，也不负责业务锁、Revision 或幂等裁决。
- 只有明确用户或角色处理资格的事项进入待办。
- 待阅、抄送、普通提醒进入 Notification，不计入 WorkItem。
- 当前 Workflow Runtime 的角色节点会先解析成真实 `wf_task_actor` 用户，因此 WorkItem 继续镜像 USER Assignment，保证“看到待办”和“实际可审批”一致；不为了展示把它改造成动态 ROLE。

## 验证

- AdminWeb `npm run build`：通过。
- 相关文件 `git diff --check`：通过，仅有现有 LF/CRLF 提示。
- Core `dotnet build --no-restore`：因 `project.assets.json` 缺失无法开始编译。
- Core `dotnet restore --configfile NuGet.Config`：仍被当前 MCP/.NET 环境的 `NuGet.Configuration.ConfigurationDefaults` / `Value cannot be null (path1)` 阻断，未继续扩大环境诊断。

## 未完成

- `claimable` 领取/释放命令未实现。
- Quartz/Reconcile 投影校准未实现。
- ERP / School 等复杂业务尚未选择第一批明确处理人场景接入。
- `115_work_item_projection.sql` 未执行正式库。
