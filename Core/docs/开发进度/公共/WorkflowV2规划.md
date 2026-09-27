# Workflow V2 规划

## 定位

现有 Workflow V1 保留作为验证实现和当前 OA 运行链，不继续向其中堆并行、会签、Service Task 等复杂能力。

Workflow V2 正式设计已完成：

`Core/docs/设计/Workflow动态表单与流程平台完整方案.md`

## 已确定

- [x] 原 ERP_A 仅作为参考，不直接迁移。
- [x] 动态表单与流程作为同一 Application 统一设计和发布。
- [x] 设计器 JSON 与 Runtime Definition 分离。
- [x] 发布版本不可变。
- [x] 动态应用与强业务绑定两种数据模式。
- [x] 安全 Rule AST，不执行任意 JavaScript / SQL / C#。
- [x] Execution Token + Node Instance 运行模型。
- [x] Task + Task Actor 支持或签 / 会签 / 加签。
- [x] append-only `wf_event` 作为流程轨迹基础。
- [x] DataSource / Assignee / Service Task 使用注册 Provider。
- [x] OA 平滑迁移；ERP 新流程直接使用 V2。
- [x] W1 Designer Metadata、Business Contract、DataSource、Rule AST、Data/Form/UI Schema 契约已落地。
- [x] Dynamic Form 服务端 Preview 已落地，Rule AST 与正式 Compiler 共用语义。
- [x] Schema Compatibility 已落地，破坏性变更需显式确认发布。
- [x] Business Contract Snapshot 已进入不可变 Version。
- [x] Workflow Route 管理与 Resolve Preview 已落地。
- [x] 管理员干预只修改 Runtime，不修改已发布流程图；高风险 Correction 使用独立权限和 append-only Event。
- [x] Business Contract 协议：复杂原生业务只暴露稳定字段 / 变量 / 动作 / 摘要，不动态表单化 ERP 单据。
- [x] Rule AST 第一版安全模型和发布校验。
- [x] DataSource Provider 协议和 `system.organization / system.department / system.user` 三个公共数据源。
- [x] Dynamic Form Data / Form / UI 三层正式拆分；`detailGrid` 第一版纳入校验。
- [x] 设计器 metadata 和发布前 validate API。
- [x] Value AST 第一版落地：安全数值运算、聚合、round/coalesce/concat，计算字段发布检查循环依赖，运行保存时 Core 重算。
- [x] Dynamic Form Record 落地：`wf_form_record` 固定不可变 Version、revision 乐观并发、服务端字段值校验。
- [x] Dynamic Form Attachment 协议落地：JSON 只存 fileId，`file_relation.biz_sub_id` 使用字段稳定 GUID，Storage 批量同步。
- [x] Runtime Rule / Value Evaluator 下沉到 Workflow Shared，Admin Preview / Route 与未来 W2 共用同一执行语义。
- [x] `IWorkflowApplicationRouteResolver` 落地，ERP/OA 原生业务无需硬编码流程 Application Code。
- [x] Workflow Version Diff 落地，按 fieldId / node key / edge key / componentId / ruleId 做结构化比较。
- [x] Business Bound 运行接入小接口已落代码：`IWorkflowBusinessBinding / IWorkflowBusinessLifecycleHandler`。
- [x] Business Field Contract 增加 `TaskEditable`；原生业务可明确禁止审批节点修改字段，Compiler 发布时强校验。
- [x] OA `oa.leave / oa.trip / oa.expense` 已完成 V2 Contract / Binding / Lifecycle 接入层；当前 Runtime 仍由 Bridge 兼容 V1，等待 W2 切换。

## W1 当前代码

已落：

```text
wf_application
wf_application_draft
wf_application_version
wf_application_route

WorkflowDefinitionCompiler
IWorkflowBusinessContractProvider
IWorkflowDataSourceProvider
IWorkflowApplicationRouteResolver
Workflow Rule AST Contract
Workflow Value AST Contract
Dynamic Form Contract
WorkflowDynamicFormRuntimeValidator
Designer Metadata API
```

发布时已校验：流程拓扑、Dynamic Data Schema、Form/UI Schema、detailGrid、DataSource、Rule AST、Business Contract、节点字段权限和业务动作。

Workflow Admin Application / HttpApi 与 System HttpApi 已编译通过，0 warning / 0 error。

## 当前阶段结论

W1 后端基础已经完成，本轮停止继续扩展 W1。

当前可以稳定依赖的能力：

```text
Application / Draft / Immutable Version
Definition Compiler
Business Contract / Contract Snapshot
DataSource Provider
Rule AST / Value AST
Dynamic Form Data / Form / UI Schema
Dynamic Form Record
Attachment Relation
Schema Compatibility
Version Diff
Workflow Route / Runtime Resolver
管理员干预边界与权限口径
```

W1 不再继续增加新节点、新审批动作或 Runtime Correction 实现。

后续如果 AdminWeb 在接设计器时发现真实契约缺口，只修契约问题，不借机提前实现 W2 Runtime。

## 后续实施顺序

1. W1 后端基础契约已基本收口，AdminWeb 继续新版设计器接线。
2. W2 Runtime Core：Execution / NodeInstance / TaskActor / Event。
3. W3 Enterprise Approval。
4. W4 Parallel / Timer / Service Task / SLA / Simulation。
5. W5 OA / ERP / 图纸 / MES 迁移与接入。

当前不迁移现有 OA V1。OA 已在线的 V1 申请链继续运行，直到 V2 Runtime 和业务接入能力达到可替换状态。

ERP 新审批不再新增 V1 流程模型，直接等待并接入 Workflow V2。

## 2026-09-27 W1 完成

- [x] 管理员干预模型补齐：Definition 与 Runtime 分离；Published Version 不允许修改。
- [x] 明确 Suspend / Resume / Terminate / Reassign / Retry / Timer Trigger 与高风险 Runtime Correction 的边界。
- [x] Runtime Correction 采用 Overlay + 新 NodeInstance Attempt，不直接修改当前节点，也不修改流程图。
- [x] 禁止 Force Complete；管理员终止使用独立 Terminated 语义。
- [x] 管理动作默认页面级权限；发布、终止、改派、Runtime Correction 等高风险动作使用独立 Action Permission。
- [x] 新增 W1 实体：`wf_application / wf_application_draft / wf_application_version / wf_application_route`。
- [x] 新增 `062_workflow_v2_definition.sql` 并注册 DbInit。
- [x] 新增 Application 管理端 API：应用、草稿、发布、版本查询。
- [x] 新增 Definition Compiler：发布时检查节点/连线、Start/End、自环、重复连线、不可达节点、无法抵达 End、流程环路、并行网关模式等；编译生成平台无关 Runtime Definition。
- [x] Runtime Definition 记录 `requiredCapabilities`，后续 Runtime 可拒绝执行尚未实现的高级节点能力。
- [x] Workflow V2 新接口首次同步 API Action 时按 `workflow.application.view / edit / publish` 分配权限。
- [x] `sys_function_action` 首批登记 Workflow V2 高风险动作权限；`SYSTEM_ADMIN / PLATFORM_OPS` 获得普通 Workflow 管理动作，`workflow.runtime.correct` 仅默认给 `SYSTEM_ADMIN`。
- [x] `wf_form_record` 与用户端 Dynamic Form Context / Validate / Save / Record Context 已落地。
- [x] Dynamic Form Record 固定 `application_version_id`，发布新版本不会自动升级旧草稿。
- [x] Record 使用 `revision` 乐观并发；服务端拒绝未知字段、错误类型和非法附件引用。
- [x] 附件 JSON 只保存 fileId，真实关系复用 `file_relation`；`biz_sub_id` 使用字段稳定 GUID。
- [x] Value AST 与 Rule AST 执行器进入 Workflow Shared；计算字段由 Core 重算，不信任客户端结果。
- [x] Workflow Route Runtime Resolver 已落地，业务模块不需要硬编码 Application Code。
- [x] Version Diff 已按稳定字段 / 节点 / 连线 / 组件 / 规则标识实现结构化比较。
- [x] `067_workflow_v2_form_record.sql` 已注册 DbInit。

下一阶段未开始：

- W2 `wf_execution / wf_node_instance / wf_task_actor / wf_event` Runtime。
- Suspend / Resume / Reassign / Correction 真实 API。没有 W2 Runtime 前禁止基于 V1 `current_node_id` 伪实现这些能力。
- Dynamic Form Designer 前端由 AdminWeb 按 W1 契约独立推进，不属于 Core W2 Runtime 前置条件。

OA 已作为首个 Business Bound 接入验证模块。W2 第一批 Runtime 完成后优先用 OA 请假打通：

```text
OA Submit
→ Business Binding
→ Route Resolve
→ Instance / Execution / NodeInstance / TaskActor
→ Lifecycle OnStarted
→ OA Pending
```

该闭环通过后，再把出差和报销从 Bridge 的 V1 实现切到同一 V2 Runtime。

W2 第一批只做最小运行闭环：

```text
Start
→ Human Approval
→ Exclusive Gateway
→ Human Approval
→ End
```

第一批必须同时解决：

```text
Execution Token
NodeInstance Attempt
Task / TaskActor
append-only Event
commandId 幂等
Business Lifecycle
Business Link
Dynamic Record Submit
Business Bound Start
```

第一批不做：

```text
Parallel Gateway
Timer
Service Task
会签 / 加签
Runtime Correction
Instance Migration
```

管理员 Runtime Correction 继续遵守现有设计：只修 Runtime，不修改 Published Version，不直接改 `current_node_id`，不提供 Force Complete。

## 数据库状态

Workflow V2 当前正式迁移：

```text
062_workflow_v2_definition.sql
067_workflow_v2_form_record.sql
```

`066_erp_master_data.sql` 属于 ERP 模块。

并发开发期间曾生成 `066_workflow_v2_form_record.sql`，该文件仅保留编号冲突说明，不进入 DbInit，不执行实际迁移。

截至本次收口，`067_workflow_v2_form_record.sql` 只完成代码登记和 DbInit 编译验证，未宣称已在本地 `aster` 数据库执行。

验证：

- `Hui.Core.Workflow.HttpApi` 编译通过：0 warning / 0 error。
- `Hui.Core.Workflow.Admin.HttpApi` 编译通过：0 warning / 0 error。
- `Hui.Core.System.HttpApi` 前轮编译通过：0 warning / 0 error。
- `Hui.Core.DbInit` 编译通过：0 warning / 0 error。
- MCP NuGet `path1` 根因已确认是 Windows SpecialFolder 环境变量缺失；补齐环境变量后 restore / build 可正常执行。
