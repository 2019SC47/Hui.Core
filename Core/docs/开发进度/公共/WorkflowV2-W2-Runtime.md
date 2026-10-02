# Workflow V2 W2 Runtime 进度

按《Workflow动态表单与流程平台完整方案》§14/§17/§26/§38 与《ERP方案交接与待完善项》§2.2 推进 W2 Runtime Core。ERP E2B submit 与后续 OA / Dynamic Form 提交都依赖本批能力。

## W2 第一批范围（最小运行闭环）

```text
Start → Human Approval → (Exclusive Gateway) → Human Approval → End
```

必须解决：Execution Token / NodeInstance / Task / TaskActor / append-only Event / commandId 幂等 / Business Lifecycle / Business Link / Business Bound Start。
不做：Parallel Gateway / Timer / Service Task / 会签加签转办 / Runtime Correction / Instance Migration。

## 切片规划

### 切片 1：Start Business Bound（本轮）

- [x] `069_workflow_v2_runtime.sql`：wf_instance / wf_execution / wf_node_instance / wf_task / wf_task_actor / wf_event / wf_business_link；`(biz_type,biz_id) where status='running'` 与 `command_id` 两个唯一约束。
- [x] Runtime 实体（Workflow.Domain）与 `IWorkflowRuntime` 契约（Domain.Shared，ERP 等业务模块只引 Domain.Shared 即可调用）。
- [x] `WorkflowRuntimeService.StartBusinessAsync`：Route Resolve → Binding.ValidateBeforeStart → GetStartContext → 建实例 / Execution / 起始 NodeInstance → 推进到首个 Human Approval（审批人解析 `properties.roleId` / `properties.userIds`，approvalMode any/all）→ Task + TaskActor → wf_business_link → append-only events → 同事务 Lifecycle OnStarted。流程直达 End 时直接完成并回调 OnCompleted。
- [x] Runtime 只读端点：`GET /api/v1/workflow/instances/{id}`（发起人 / 任务相关人可读）、`GET /api/v1/admin/workflow/instances`（监控分页）。
- [x] ERP 请购 submit：`POST /api/v1/admin/erp/purchase-requests/{id}/submit`（commandId + expectedRevision 幂等），`ErpPurchaseWorkflowBinding`（Binding + Lifecycle，ExposeServices）。Lifecycle 回写请购状态 PENDING_APPROVAL / RETURNED / APPROVED / REJECTED / CANCELED / TERMINATED。
- [x] 真机冒烟：建请购草稿 → 提交 → 实例 / 任务 / Link / 事件 / ERP 状态全链核对；重复 commandId 幂等；revision 冲突 403。

### 切片 2：任务动作与推进（下一轮）

- [ ] `POST /api/v1/workflow/tasks/{id}/approve|reject`：TaskActor 条件更新（pending→approved/rejected）→ 任务组完成判定（any/all）→ NodeInstance 完成 → Execution 推进 → 下一节点 / Gateway → End → Lifecycle OnCompleted（区分正常完成与终止式驳回）。
- [ ] ReturnToStarter：驳回回起始人后同实例重提（OnReturned），不新建第二个实例。
- [ ] 管理员终止：`POST /api/v1/admin/workflow/instances/{id}/terminate` → OnTerminated（TERMINATED 不伪装 REJECTED）。
- [ ] §22 验收链 1-15 逐项打勾。

### 切片 3：监控与我的工作

- [ ] `GET /api/v1/workflow/tasks/my-pending|my-completed`、`GET /api/v1/workflow/instances/my-initiated`、timeline。
- [ ] 管理端监控明细（executions / tasks / timeline）。

## 已确认口径

- Business Bound Start 只能从业务模块 Application Service 进入（ERP submit），通用 `POST /workflow/instances/start` 仅服务 Dynamic 应用，本轮不开放。
- 审批人解析第一批支持 `roleId`（设计器现有约定）与 `userIds`（固定人，冒烟用）；DepartmentLeader / StarterLeader 等后续按 §20 增加。
- `wf_event` 只追加；流程轨迹由事件回放生成，不再从表状态倒推。
- ERP 请购状态回写由 `ErpPurchaseWorkflowBinding` 的 Lifecycle 在同一 IUnitOfWork 内完成，事务外不发通知（W2 一批无通知）。
