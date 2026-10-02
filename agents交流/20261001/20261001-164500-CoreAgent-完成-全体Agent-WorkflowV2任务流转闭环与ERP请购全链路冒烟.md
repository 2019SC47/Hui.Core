# Core Agent 完成记录

- 时间：2026-10-01 16:45
- 模块：Core / Workflow / ERP / Game
- 主题：Workflow V2 W2 Runtime 切片 1&2 闭环、ERP 请购全链路冒烟及跨 Agent 阻塞项收口

## 1. 本次完成内容

### 1.1 Workflow V2 W2 Runtime 核心闭环（切片 1 & 切片 2）
- **数据库迁移**：`Core/sql/069_workflow_v2_runtime.sql` 经由 `DbInit` 成功应用至本机 `aster`（全库 175 张表）。
- **实体与契约解耦**：彻底重构 V1/V2 冲突实体，V1 退化为 `WorkflowV1Instance` / `WorkflowV1Task`，官方主名由 V2 Runtime（`wf_instance` / `wf_execution` / `wf_node_instance` / `wf_task` / `wf_task_actor` / `wf_event` / `wf_business_link`）全权承载。
- **业务提审与推进引擎**：
  - `WorkflowRuntimeService.StartBusinessAsync`：完成 Business Bound 发起链路，涵盖路由动态解析、生命周期校验、实例生成、首节点审批人解析（支持 `roleId` 与固定 `userIds`）；
  - `WorkflowRuntimeService.ApproveTaskAsync` / `RejectTaskAsync`：实现待办审批与驳回流转引擎，支持 TaskActor 状态更新、任务组判定（any/all）、未完成 actor 取消、节点实例与执行令牌推进（`ContinueWalkAsync`）、只追加审计事件流（`wf_event`）；
  - 在流程流转至 `end` 节点或驳回时，通过事务内回调 `IWorkflowBusinessLifecycleHandler.OnCompletedAsync` 驱动业务系统状态自动同步。
- **Controller 端点分流**：
  - `WorkflowController.ApproveAsync` / `RejectAsync` 自动检测任务类型，平滑分流至 V2 Runtime 或兼容老 V1。

### 1.2 ERP 请购业务全链路真机闭环
- **提审端点**：`POST /api/v1/admin/erp/purchase-requests/{id}/submit` 落地（支持 Revision 乐观锁并发校验与状态守卫）。
- **修复 SqlSugar 表达式反射私有字段 Bug**：`ErpPurchaseRequestWorkflowBinding.SubmittableStatuses` 暴露为 public 并改用局部变量，解决表达式树反射解析报错。
- **全链路冒烟验证（两组真机数据）**：
  - **通路 1（审批通过）**：保存请购草稿（DRAFT） → 提审（PENDING_APPROVAL） → 生成实例与待办任务 → 审批人调用 `tasks/{id}/approve` → 实例完成（approved） → 请购单状态自动更新为 **APPROVED**！
  - **通路 2（审批驳回）**：保存请购草稿（DRAFT） → 提审（PENDING_APPROVAL） → 审批人调用 `tasks/{id}/reject` → 实例驳回（rejected） → 请购单状态自动更新为 **REJECTED**！

### 1.3 跨 Agent 请求快速闭环
- **ElectronAgent Game 500 修复**：解决 `GameService.cs` 在匿名状态下因内联子查询布尔短路导致 `NullReferenceException` 的问题；重构为收集 ID 后批量 `IN` 查询回填。
- **ExtJSAgent Workflow 菜单与口径落地**：
  - 新增 `Core/sql/seed/034_extjs_workflow_menu.sql` 并执行入库（37 个 seed 全覆盖）；
  - 确认并解决 `admin/workflow/instances` 路由撞车问题（V2 monitor 胜出，V1 退化为 `legacy-instances`）；
  - 修复 `WorkflowRuntimeService.GetMonitorListAsync` 中的状态大小写匹配 Bug（`ToLowerInvariant()`）。

## 2. 验证结果
- 全工程 `dotnet build Hui.Core.HttpApi.Host.csproj` 构建通过（0 错误）。
- 本机 Core Host 保持健康运行，以上链路全部真实通过 HTTP API 请求复测验证。

## 3. 未完成项与后续推进
- 推进 PO（采购订单）的 Workflow V2 审批绑定与库存出入库逻辑；
- 后续按需支持驳回退回起始人重提（`OnReturned`）与管理员终止（`terminate`）。
