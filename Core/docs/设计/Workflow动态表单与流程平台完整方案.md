# Workflow 动态表单与流程平台完整方案

> 2026-10-02：用户支持测试项目重建。[Workflow详细方案](../../../docs/设计/详细方案/02-Workflow详细方案.md)补齐目标表、命令和v2接口，默认单一运行引擎，旧V1只作测试资料。本文继续提供业务场景与设计器细节，冲突结构按新目标；本次没有执行数据库或代码重建。

## 1. 定位

PEMS Workflow 第二代不是对现有 `wf_model / wf_instance / wf_task` 的简单增强，也不是把 ERP_A 的 LogicFlow 原样迁移。

目标是建设一套可以长期支撑 OA、ERP、MES、图纸、平台运营和纯动态申请场景的流程平台：

```text
应用定义
  +
拖拽动态表单
  +
可视化流程设计
  +
发布与版本
  +
流程运行时
  +
业务接入
  +
统一待办 / 已办 / 轨迹 / 通知
```

原 ERP_A 只作为业务语义和交互经验来源。PEMS 需要在解耦、动态表单、复杂节点、运行时模型、版本、仿真、审计和多端渲染上明显更完整。

## 2. 原 ERP 参考边界

值得吸收：

- 拖拽流程图。
- 开始 / 审批 / 条件 / 结束节点。
- 连线防呆。
- 条件分支。
- 字段权限。
- 草稿与发布。
- 流程仿真。
- 审批人配置。
- 流程实例、待办、已办和历史。
- 驳回、转办、加签、会签等企业审批语义。
- 业务生命周期 Hook。

明确不复制：

- 业务表保存当前流程节点。
- 业务 Manager 自己算下一节点。
- 每个业务各写 Submit / Pass / Reject。
- 大型 `WorkflowUtil / LogicFlowUtil`。
- 设计器 JSON 直接作为运行引擎协议。
- 任意 JavaScript / SQL / C# 动态执行。
- 流程内部结构渗透到业务页面。

## 3. 总体分层

```text
Workflow Platform
├─ Application Definition
│  ├─ 应用基本信息
│  ├─ Dynamic Form Designer
│  ├─ Workflow Designer
│  ├─ Rules
│  └─ Settings
│
├─ Publish / Compile
│  ├─ 校验
│  ├─ 编译
│  ├─ 版本固化
│  └─ Runtime Definition
│
├─ Runtime Engine
│  ├─ Instance
│  ├─ Execution Token
│  ├─ Node Instance
│  ├─ Human Task
│  ├─ Task Actor
│  ├─ Timer
│  └─ Event History
│
├─ Form Runtime
│  ├─ Schema Renderer Contract
│  ├─ Dynamic Form Record
│  └─ Business Form Binding
│
└─ Integration
   ├─ Business Binding
   ├─ Lifecycle Hook
   ├─ Notification
   ├─ Storage
   ├─ Scheduler
   └─ OperationLog
```

## 4. 核心原则

### 4.1 设计器与运行时分离

LogicFlow 只是一种设计器实现。

AdminWeb、ExtJS 或未来其他技术栈都可以产生设计数据，但 Core 不直接执行设计器原始 JSON。

发布链：

```text
Designer Draft
    ↓
Definition Validator
    ↓
Definition Compiler
    ↓
Runtime Definition
    ↓
Immutable Version
```

运行引擎只认识 Core 自己的 Runtime Definition。

### 4.2 发布版本不可变

正在运行的实例必须永久绑定启动时的发布版本。

新版本发布后：

- 新实例使用新版本。
- 在途实例继续旧版本。
- 历史版本不得覆盖修改。
- 回退版本采用“基于历史版本重新发布一个新版本”，不修改旧版本。

### 4.3 表单是一等模型

动态表单不是 Workflow 节点的附件。

流程应用同时包含：

```text
Data Schema
Form Schema
UI Schema
Rule Schema
Flow Definition
Settings
```

### 4.4 业务数据归业务所有

支持两种模式：

#### Dynamic

流程平台自己保存表单数据。

适合：

- 通用申请。
- 报名。
- 申诉。
- 简单行政申请。
- 临时业务应用。

#### Business Bound

ERP / OA / MES 等业务仍保存自己的业务表。

Workflow 只负责：

- 表单展示 Schema。
- 流程执行。
- 字段权限。
- 生命周期通知。

不复制一份业务数据到 Workflow。

## 5. Definition 模型

### 5.1 `wf_application`

稳定应用身份。

建议字段：

```text
id
application_code
application_name
business_system_code
category
application_type       dynamic / business
biz_type               可空
description
enabled
current_version_id
created_by
created_at
updated_by
updated_at
```

示例：

```text
oa.leave
erp.purchase.request
erp.contract.apply
erp.drawing.revision
```

### 5.2 `wf_application_draft`

每个应用保留一份当前设计草稿。

建议：

```text
application_id
revision
designer_data
data_schema
form_schema
ui_schema
rule_schema
flow_schema
settings
updated_by
updated_at
```

`revision` 用于设计端乐观并发控制。

自动保存时：

```text
client revision = 15
server revision = 15
→ 保存成功，revision = 16
```

多人误打开同一设计器时，不允许后保存直接覆盖前一人的修改。

### 5.3 `wf_application_version`

不可变发布版本。

```text
id
application_id
version_no
schema_version
designer_snapshot
data_schema
form_schema
ui_schema
rule_schema
flow_definition
runtime_definition
settings
checksum
published_by
published_at
```

重要规则：

- 发布后不可更新。
- 不物理删除已被实例使用的版本。
- `runtime_definition` 是真正运行协议。

## 6. 动态表单设计

## 6.1 Schema 分层

### Data Schema

描述数据结构：

```text
字段 key
字段 id
数据类型
是否必填
数组 / 对象关系
默认值
基础校验
```

### Form Schema

描述业务控件：

```text
label
controlType
placeholder
dataSource
formatter
precision
multiple
附件限制
明细列
```

### UI Schema

描述布局：

```text
行列
span
section
tabs
collapse
分组
宽度
展示顺序
labelWidth
```

### Rule Schema

描述：

- 显隐。
- 必填动态变化。
- 禁用。
- 计算字段。
- 联动。
- 跨字段校验。

## 6.2 第一批正式控件

基础：

```text
text
textarea
number
currency
percentage
date
datetime
dateRange
time
select
radio
checkbox
switch
```

平台选择：

```text
userPicker
departmentPicker
organizationPicker
```

业务通用：

```text
attachment
image
richText
entityPicker
```

布局：

```text
section
group
tabs
divider
description
```

ERP 必须第一版就支持：

```text
detailGrid
```

明细表格支持：

- 增删行。
- 行内字段校验。
- 小计。
- 总计。
- 行字段联动。
- 只读列。
- 节点级列权限。
- 可配置最少 / 最大行数。

## 6.3 字段稳定标识

每个字段必须同时有：

```text
fieldId  = 稳定 GUID
fieldKey = 业务键
```

已经发布过的字段不允许随意修改 `fieldKey`。

改 label 不影响流程规则。

如果必须更换业务 key，应作为新字段处理，避免历史版本条件和实例数据失效。

## 6.4 数据源

禁止在设计器里直接填写 SQL。

禁止任意 URL 直接请求。

采用注册式 DataSource Provider：

```text
static
system.user
system.department
system.organization
dictionary
business.lookup
```

业务模块可以注册：

```text
erp.project
erp.supplier
erp.material
erp.warehouse
```

统一接口：

```text
GET /api/v1/workflow/data-sources/{providerCode}/options
```

支持：

- keyword。
- pageIndex / pageSize。
- parentId。
- dependency values。

不允许设计器绕过业务权限直接查数据。

## 7. 统一规则引擎

现有 `amount > 5000` 字符串比较只能作为第一版验证。

第二代不使用 `eval`。

不执行 JavaScript、C# 或 SQL 表达式。

正式规则采用结构化 AST。

示例：

```json
{
  "op": "and",
  "items": [
    {
      "left": { "type": "field", "path": "form.amount" },
      "operator": ">",
      "right": { "type": "const", "value": 5000 }
    },
    {
      "left": { "type": "context", "path": "starter.departmentId" },
      "operator": "in",
      "right": { "type": "const", "value": ["..."] }
    }
  ]
}
```

同一 Rule Engine 服务于：

- 流程条件。
- 表单显隐。
- 动态必填。
- 节点跳过。
- 审批人规则。
- Service Task 输入映射。
- 自动完成条件。

第一批运算符：

```text
== != > >= < <=
in notIn
contains notContains
isEmpty notEmpty
startsWith endsWith
```

内置有限函数：

```text
now
today
dateDiff
sum
count
round
```

## 8. Workflow Designer

逻辑页面：

```text
workflow.application.designer
```

设计器建议：

```text
┌────────────────────────────────────────────┐
│ 应用信息 / 保存 / 校验 / 仿真 / 发布 / 版本 │
├─────────┬────────────────────┬─────────────┤
│ 节点库   │      流程画布       │ 属性面板     │
│          │                    │             │
│ 开始     │                    │ 审批人       │
│ 审批     │                    │ 会签规则     │
│ 条件     │                    │ 字段权限     │
│ 并行     │                    │ 驳回策略     │
│ 抄送     │                    │ SLA          │
│ 服务     │                    │              │
│ 定时     │                    │              │
│ 结束     │                    │              │
└─────────┴────────────────────┴─────────────┘
```

## 9. 节点模型

## 9.1 Start

配置：

- 谁可以发起。
- 是否允许保存草稿。
- 是否允许撤销。
- 发起前校验策略。

## 9.2 Human Approval

审批节点是核心节点。

审批人策略：

```text
fixedUser
fixedRole
departmentLeader
starterDepartmentLeader
starterLeader
formUserField
formDepartmentLeader
businessResolver
selfSelect
```

`businessResolver` 由后端已注册 Provider 处理，不允许脚本计算审批人。

审批模式：

```text
any                 任一通过
all                 全部通过
percentage          达到比例
sequential          顺序会签
```

节点策略：

- 是否允许驳回。
- 是否允许转办。
- 是否允许委托。
- 是否允许加签。
- 是否允许申请人撤回。
- 审批人为空处理策略。
- 审批人与发起人相同时处理策略。
- SLA。

审批人为空禁止静默自动选管理员。

必须显式配置：

```text
fail
skip
```

## 9.3 Exclusive Gateway

条件分支。

规则：

- 多条条件边。
- 必须支持优先级。
- 最多一个 Default。
- 发布前检测不可达分支。

## 9.4 Parallel Gateway

支持并行分支。

```text
Parallel Split
       ├─ 法务审批
       ├─ 财务审批
       └─ 技术审批
               ↓
         Parallel Join
```

Join 第一批支持：

```text
all
any
```

## 9.5 CC

抄送不生成可审批待办。

产生：

- 抄送记录。
- Notification。
- 流程轨迹事件。

## 9.6 Service Task

服务节点只能调用已经在 Core 注册的 Provider。

示例：

```text
erp.purchase.create-order
erp.budget.reserve
notification.send
```

禁止设计器填写任意 C# 类名、SQL 或内部 URL。

配置：

- providerCode。
- inputMapping。
- outputMapping。
- retryPolicy。
- failurePolicy。

## 9.7 Timer

支持：

```text
delay
dueAt
```

用于：

- 等待 2 天。
- 到期自动继续。
- 超时提醒。
- 超时升级。

运行依赖现有 Scheduler / Quartz。

## 9.8 End

允许配置：

```text
approved
rejected
cancelled
custom result code
```

## 10. 节点字段权限

每个 Human Task 节点都可以配置字段权限：

```text
edit
readonly
hidden
```

还应支持：

```text
requiredOverride
```

明细表支持列级权限。

关键规则：

**字段权限必须由 Core 再校验一次。**

前端把 readonly 字段偷偷 POST 回不同值时，Core 必须拒绝或忽略。

不能只靠页面禁用控件。

## 11. 驳回模型

节点可配置：

```text
terminate               驳回并结束
toStarter               退回发起人
toPrevious              上一审批节点
toSpecifiedNode         指定可退节点
```

退回后支持：

```text
resubmitFromReturnedNode
restartFromTarget
```

禁止在运行时由前端任意输入 nodeId 跳转。

可退节点必须来自发布版本允许范围。

## 12. 转办 / 委托 / 加签

### 转办

当前处理人将任务完全转给其他人。

原审批人失去当前任务操作权。

### 委托

当前审批人临时委托其他人处理。

历史保留：

```text
owner
delegate
```

### 加签

支持：

```text
before
parallel
after
```

第一批实现优先：

```text
parallel
after
```

## 13. Runtime 为什么必须重建

当前第一版只有：

```text
wf_instance.current_node_id
wf_task
```

它只能表达单线串行审批。

无法正确表示：

- 并行分支。
- 多个活动节点。
- 会签。
- 定时等待。
- Service Task。
- 子流程。
- 加签。

因此 V2 运行时必须引入 Execution Token。

## 14. Runtime 表模型

## 14.1 `wf_instance`

保留流程实例概念，但升级字段。

建议：

```text
id
instance_no
application_id
application_version_id
business_system_code
org_id
biz_type
biz_id
form_record_id
title
priority
starter_id
status
variables jsonb
started_at
completed_at
cancelled_at
```

`current_node_id` 不再作为执行依据。

可以保留一个 `current_summary` 只用于列表显示。

## 14.2 `wf_execution`

表示运行中的流程 Token。

```text
id
instance_id
parent_execution_id
current_node_id
state
branch_key
created_at
completed_at
```

并行 Split 时：

```text
1 token
→ 3 execution token
```

Join 时再合并。

## 14.3 `wf_node_instance`

记录节点每一次实际进入。

```text
id
instance_id
execution_id
node_id
node_type
node_name
sequence
status
input_snapshot
output_snapshot
entered_at
completed_at
```

同一个流程节点因为退回重新进入，可以产生多个 Node Instance。

## 14.4 `wf_task`

Human Approval 的节点级任务。

```text
id
instance_id
node_instance_id
task_name
approval_mode
status
field_permissions
due_at
created_at
completed_at
```

不再把一个审批节点简单等价成一个审批人。

## 14.5 `wf_task_actor`

实际审批参与者。

```text
id
task_id
user_id
actor_type
sequence
status
action
comment
delegated_from
transferred_from
handled_at
```

会签和或签通过这里表达。

示例：

```text
task = 财务会签
actors:
  张三 approved
  李四 pending
  王五 approved
```

## 14.6 `wf_event`

只追加，不更新。

所有关键运行事件记录：

```text
instance_started
node_entered
task_created
task_approved
task_rejected
task_transferred
task_delegated
task_added_sign
node_completed
timer_created
timer_triggered
service_started
service_succeeded
service_failed
instance_completed
instance_cancelled
instance_terminated
```

流程轨迹直接基于 `wf_event` 生成。

不要再通过当前表状态倒推完整历史。

## 14.7 `wf_timer`

```text
id
instance_id
node_instance_id
timer_type
due_at
status
job_key
created_at
triggered_at
```

## 14.8 `wf_cc`

可选独立表：

```text
id
instance_id
node_instance_id
user_id
read_at
created_at
```

用于“抄送给我”列表和已读状态。

## 15. 动态表单运行数据

仅 `application_type=dynamic` 使用平台数据表。

### `wf_form_record`

```text
id
application_id
application_version_id
owner_user_id
org_id
status
data jsonb
created_at
updated_at
```

PostgreSQL `jsonb` 作为第一版动态字段存储。

先不做复杂 EAV。

通用查询先支持：

- 固定系统字段。
- JSONB 等值 / 范围条件。
- GIN 搜索。

后续确有动态字段大规模排序 / 聚合需求，再增加可索引字段模型，不提前做。

## 16. Attachment

动态表单文件继续走 Storage。

建议：

```text
bizType = workflow-form-record
bizId   = formRecordId
bizSubId = fieldId
```

不创建 Workflow 文件二进制表。

## 17. Business Bound 接入

正式业务不复制数据到 `wf_form_record`。

新增业务接入协议。

不要设计一个几十个方法的超级接口。

正式拆成两个小接口。

### `IWorkflowBusinessBinding`

负责：

```text
CanHandle(bizType)
GetStartContextAsync
GetFormDataAsync
ValidateBeforeStartAsync
ApplyTaskFormPatchAsync
```

### `IWorkflowBusinessLifecycleHandler`

负责：

```text
OnStartedAsync
OnStatusChangedAsync
OnCompletedAsync
OnCancelledAsync
```

接口已进入 Workflow Shared。现有 `IWorkflowBusinessHandler` 只服务 V1 兼容链，V2 Runtime 不继续扩展它。

Business Field Contract 增加：

```text
TaskEditable
```

用于表达“这个原生业务字段是否允许审批节点修改”。

规则：

- `TaskEditable=true`：设计器可配置 `edit / readonly / hidden`，最终仍受业务权限约束。
- `TaskEditable=false`：只允许 `readonly / hidden`，配置 `edit` 时发布失败。

这样不会出现设计器允许编辑、Business Binding 最终又拒绝的契约冲突。

## 18. 表单数据更新规则

业务绑定模式下，审批节点可编辑业务字段。

客户端提交：

```text
fieldPatch
```

Core 流程层先根据当前节点字段权限过滤。

再交给 `IWorkflowBusinessBinding.ApplyTaskFormPatchAsync()`。

业务模块负责最终业务校验和落库。

这样 Workflow 不需要知道 ERP 的采购字段结构。

## 19. 上下文变量

规则引擎统一数据空间：

```text
form.*
starter.*
instance.*
business.*
system.*
```

例如：

```text
form.totalAmount
starter.userId
starter.departmentId
starter.organizationId
business.projectId
instance.priority
```

上下文在启动和节点进入时由 Core + Business Binding 构造。

## 20. 审批人解析

新增 Resolver 体系，但保持小而明确。

```text
IWorkflowAssigneeResolver
```

每个 resolver 只负责一种策略。

内置：

```text
FixedUserResolver
RoleResolver
DepartmentLeaderResolver
StarterLeaderResolver
FormUserResolver
BusinessResolver
```

发布时可以验证静态 Resolver。

动态 Resolver 在运行时解析。

## 21. Service Task Provider

```text
IWorkflowServiceTaskHandler
```

按 `providerCode` 注册。

例如：

```text
erp.budget.reserve
erp.purchase.generate-po
notification.send
```

外部副作用原则：

- 数据库内部同步动作可参与当前 UoW。
- 外部 HTTP / MQ 等未来通过 Outbox / Retry。
- 不把外部调用伪装成数据库事务。

## 22. 发布校验

发布必须服务端校验。

不能只信设计器。

### 表单

- fieldId 唯一。
- fieldKey 唯一。
- 控件类型存在。
- dataSource Provider 存在。
- 规则引用字段存在。
- 明细字段结构合法。
- 计算依赖无明显循环。

### 流程

- 只能一个 Start。
- 至少一个 End。
- Start 不允许入线。
- End 不允许出线。
- 禁止自环。
- 禁止重复同向边。
- 所有节点可从 Start 到达。
- 非结束节点不能无后续。
- Gateway Default 唯一。
- 条件引用存在字段。
- Human Task 审批策略有效。
- 字段权限引用存在字段。
- Service Provider 存在。
- Timer 配置合法。
- Parallel Split / Join 配对合法。

## 23. 流程仿真

仿真不再只由前端自己解析图。

正式接口：

```text
POST /api/v1/admin/workflow/applications/{id}/simulate
```

输入：

- 当前草稿或指定版本。
- 表单模拟数据。
- 发起人模拟上下文。

返回：

```text
trace
matchedEdges
resolvedAssignees
skippedNodes
warnings
finalResult
```

AdminWeb / ExtJS 只负责动画高亮。

仿真和正式 Runtime 必须复用同一 Rule Engine / Compiler 逻辑，避免“设计器能跑，后端不能跑”。

## 24. Runtime Definition

发布后的 `runtime_definition` 不包含画布坐标、颜色等 UI 数据。

只保存运行所需：

```text
nodes
edges
node policies
rules
assignment rules
field permissions
timer policies
service providers
```

设计器坐标只在 `designer_snapshot` 中保留。

## 25. 任务 Context API

运行端不应该自己拼十几个接口。

新增：

```text
GET /api/v1/workflow/tasks/{id}/context
```

返回：

```text
task
instance
application
version
formSchema
uiSchema
formData
fieldPermissions
allowedActions
timelineSummary
```

AdminWeb / ExtJS / H5 / UniApp 使用相同契约。

## 26. Runtime API

### 应用与发起

```text
GET  /api/v1/workflow/applications/{code}/start-context
POST /api/v1/workflow/instances/start
GET  /api/v1/workflow/instances/{id}
GET  /api/v1/workflow/instances/{id}/timeline
POST /api/v1/workflow/instances/{id}/withdraw
```

### 我的工作

```text
GET /api/v1/workflow/tasks/my-pending
GET /api/v1/workflow/tasks/my-completed
GET /api/v1/workflow/instances/my-initiated
GET /api/v1/workflow/cc/my
```

### Task

```text
GET  /api/v1/workflow/tasks/{id}/context
POST /api/v1/workflow/tasks/{id}/approve
POST /api/v1/workflow/tasks/{id}/reject
POST /api/v1/workflow/tasks/{id}/transfer
POST /api/v1/workflow/tasks/{id}/delegate
POST /api/v1/workflow/tasks/{id}/add-sign
```

不增加业务专属：

```text
/purchase/pass
/contract/reject
```

## 27. Definition 管理 API

```text
GET  /api/v1/admin/workflow/applications
GET  /api/v1/admin/workflow/applications/{id}
POST /api/v1/admin/workflow/applications/save
POST /api/v1/admin/workflow/applications/{id}/enable
POST /api/v1/admin/workflow/applications/{id}/disable
```

设计草稿：

```text
GET  /api/v1/admin/workflow/applications/{id}/draft
PUT  /api/v1/admin/workflow/applications/{id}/draft
POST /api/v1/admin/workflow/applications/{id}/validate
POST /api/v1/admin/workflow/applications/{id}/simulate
POST /api/v1/admin/workflow/applications/{id}/publish
```

版本：

```text
GET  /api/v1/admin/workflow/applications/{id}/versions
GET  /api/v1/admin/workflow/versions/{versionId}
GET  /api/v1/admin/workflow/versions/{versionId}/compare/{otherVersionId}
POST /api/v1/admin/workflow/versions/{versionId}/publish-as-new
```

## 28. 实例监控 API

```text
GET  /api/v1/admin/workflow/instances
GET  /api/v1/admin/workflow/instances/{id}
GET  /api/v1/admin/workflow/instances/{id}/timeline
GET  /api/v1/admin/workflow/instances/{id}/executions
GET  /api/v1/admin/workflow/instances/{id}/tasks
POST /api/v1/admin/workflow/instances/{id}/terminate
```

第一版不提供管理员任意“跳节点”能力。

确需人工修复时以后增加受审计的管理员修复功能，不能一开始就给危险万能按钮。

## 29. Form Designer 管理 API

Form Designer 与 Workflow Application 共用 Draft，不再建立两个互不相关的发布入口。

辅助接口：

```text
GET /api/v1/admin/workflow/control-types
GET /api/v1/admin/workflow/data-sources
GET /api/v1/admin/workflow/assignee-strategies
GET /api/v1/admin/workflow/service-task-providers
```

## 30. 多端 Renderer

同一逻辑表单由不同技术栈实现 Renderer：

```text
AdminWeb FormRenderer
ExtJS FormRenderer
H5 FormRenderer
UniApp FormRenderer
```

Renderer 只处理：

- Schema → 控件。
- 值绑定。
- 基础客户端校验。
- 动态显隐。
- 节点字段权限展示。

最终校验仍以 Core 为准。

## 31. 设计器技术栈

设计器逻辑页面统一。

第一实现可以继续使用 AdminWeb + LogicFlow。

但：

- LogicFlow 不是 Core Runtime Contract。
- ExtJS 以后可以实现同一逻辑设计页。
- 即使未来换画布库，只改 Designer Adapter。

## 32. 动态应用页面

纯动态应用发布后，可以由客户端自动形成标准页面：

```text
列表
新增
编辑
详情
我的申请
流程轨迹
```

列表展示字段由应用 `settings.listColumns` 配置。

不要生成 Vue / ExtJS 代码文件。

## 33. 数据权限

流程权限拆三层：

### 设计权限

```text
workflow.application.manage
workflow.application.publish
```

### 监控权限

```text
workflow.instance.monitor
workflow.instance.terminate
```

### 运行权限

任务是否可处理不依赖“workflow.manage”。

由：

- 当前登录人。
- Task Actor。
- 委托关系。
- 业务发起权限。

共同决定。

## 34. 多组织

实例启动时固化：

```text
orgId
starterDepartmentId
businessSystemCode
```

避免审批过程中用户切换组织后影响历史实例判断。

审批人动态解析默认基于实例组织上下文，而不是当前浏览器后来切换的组织。

## 35. SLA / 超时

Human Task 支持：

```text
dueDuration
remindBefore
timeoutAction
```

第一批 timeoutAction：

```text
none
notify
escalate
```

自动 approve / reject 暂不默认开放。

所有 SLA 由 Scheduler 驱动，不在 HTTP 请求里等待。

## 36. Notification

任务创建：

→ 通知实际 Task Actor。

任务完成：

→ 按配置通知发起人 / 抄送人。

超时：

→ 提醒当前处理人 / 升级人。

继续复用 `sys_notification`。

Workflow 不再自建一套通知中心。

## 37. 审计

流程审计至少包括：

- Definition 保存。
- 发布。
- 启停。
- Instance 启动。
- 所有 Task Action。
- 转办。
- 委托。
- 加签。
- 终止。
- Service Task 错误。
- 管理员操作。

运行过程用 `wf_event` 保存业务轨迹。

管理操作同时进入 OperationLog。

## 38. 幂等与并发

必须处理：

### 启动

同一业务单据默认只允许一个 Running 实例。

唯一约束继续保留：

```text
biz_type + biz_id + running
```

### 审批

Task Actor Action 必须条件更新：

```text
pending → approved
```

重复点击第二次不能再次推进流程。

### 并行 Join

Join 判定必须依赖 Execution 状态和数据库条件，不依赖客户端状态。

## 39. 事务边界

一次普通审批：

```text
更新 task actor
→ 判断 task group 完成
→ 完成 node instance
→ 推进 execution
→ 创建下一 node/task
→ 写 wf_event
→ 调用业务数据库 Hook
```

同数据库操作统一 `IUnitOfWork`。

外部副作用不强行和数据库放一个事务。

## 40. 子流程

完整目标保留子流程能力。

但排在并行、会签、服务节点稳定之后。

子流程配置：

```text
applicationCode
versionPolicy=currentPublished
inputMapping
outputMapping
waitForCompletion
```

不在第一批 Runtime 开发范围。

## 41. 流程版本迁移

默认不迁移在途实例。

```text
V1 running → 继续 V1
V2 published → 新实例使用 V2
```

以后如果真实业务提出“强制换版”，再单独设计 Instance Migration。

不要第一版做自动迁移。

## 42. 设计器发布体验

发布前展示检查结果：

```text
Error
Warning
Info
```

Error 必须修复才能发布。

例如：

```text
[Error] 财务审批没有审批人策略
[Error] 条件节点存在两条默认分支
[Warning] 金额字段从未被任何条件使用
[Warning] 服务节点无失败提醒
```

## 43. 版本 Diff

版本对比不只是 JSON 文本 Diff。

服务端生成结构化差异：

```text
新增节点
删除节点
审批人策略变化
条件变化
字段新增 / 删除
字段权限变化
表单布局变化
服务节点配置变化
```

这会明显超过原 ERP 的版本体验。

## 44. 测试与仿真

发布前至少支持：

- 单路径仿真。
- 条件边测试。
- 审批人解析测试。
- 并行分支测试。
- 字段权限测试。
- 表单 Rule 测试。

后续可以增加保存测试用例：

```text
wf_definition_test_case
```

但不是第一批必须建表。

## 45. 与 OA 的关系

当前 OA 已经接 V1 Workflow。

不要立刻推翻现有 OA 功能。

迁移路线：

```text
OA V1 正常运行
   ↓
Workflow V2 Definition / Runtime 完成
   ↓
建立 OA_LEAVE / OA_TRIP / OA_EXPENSE V2 应用
   ↓
OA Adapter 切 V2
   ↓
旧 V1 实例自然结束
```

## 46. 与 ERP 的关系

ERP 新模块原则：

**直接接 Workflow V2，不再新增 V1 模型。**

优先流程：

```text
采购申请
付款申请
合同申请
预算调整
图纸审核
技术变更
```

这也是为什么 Workflow V2 应在 ERP 大规模铺审批前完成核心 Runtime。

## 47. 与 School 的关系

School 当前边界不变。

School 第一版审批继续使用自己的状态和审批记录。

未来如需平台 Workflow，只通过适配层接，不让 `school_*` 表结构依赖 `wf_*`。

## 48. 与 MES 的关系

MES 主要使用 Workflow 的场景：

- 异常升级。
- 停机审批。
- 质量让步 / 偏差审批。
- 技术变更。

生产执行本身不是审批流程，不应全部塞进 Workflow。

## 49. V1 的处理

现有：

```text
wf_model
wf_instance
wf_task
WorkflowGraphEngine
```

定位改为：

> V1 验证实现。

不要继续给 `WorkflowGraphEngine` 堆并行、会签、Service Task 等复杂逻辑。

V2 建立稳定后：

1. 保留旧 Runtime 只服务旧实例。
2. 新应用全部使用 V2。
3. 无旧实例后再决定是否删除 V1 表和代码。

## 50. 开发阶段

### Phase W1：Definition + Dynamic Form

完成：

- `wf_application`。
- `wf_application_draft`。
- `wf_application_version`。
- Form Schema。
- UI Schema。
- Rule AST。
- DataSource Provider。
- 拖拽表单设计器。
- 草稿自动保存。
- 发布校验。

此阶段不切现有 OA Runtime。

### Phase W2：Runtime Core

完成：

- V2 Instance。
- Execution Token。
- Node Instance。
- Task + Task Actor。
- Event History。
- 串行审批。
- Exclusive Gateway。
- Runtime Context API。

### Phase W3：Enterprise Approval

完成：

- Role / Leader / Form Field 审批人。
- 或签。
- 会签。
- 顺序会签。
- 驳回指定节点。
- 转办。
- 委托。
- 加签。
- CC。
- 字段权限服务端校验。

### Phase W4：Advanced Runtime

完成：

- Parallel Gateway。
- Timer。
- SLA / Reminder / Escalation。
- Service Task。
- Retry。
- 仿真。
- 结构化 Version Diff。

### Phase W5：Business Migration

完成：

- OA 切 V2。
- ERP 采购第一批流程。
- ERP 合同 / 预算。
- 图纸审核。
- MES 异常审批。

### Phase W6：Advanced Optional

后续：

- 子流程。
- 保存仿真测试用例。
- Instance Migration。
- 更复杂动态表单查询索引。
- 流程运营统计。

## 51. 第一批数据库表

正式 V2 核心建议：

```text
wf_application
wf_application_draft
wf_application_version

wf_form_record

wf_instance
wf_execution
wf_node_instance
wf_task
wf_task_actor
wf_event
wf_timer
wf_cc
```

注意：

这是最终目标模型，不要求一次迁移脚本全部落完。

按 Phase 分批建表。

## 52. 页面规划

管理端逻辑页面：

```text
workflow.home
workflow.application
workflow.application.designer
workflow.application.version
workflow.instance.monitor
workflow.instance.detail
```

运行端逻辑页面：

```text
workflow.todo
workflow.completed
workflow.initiated
workflow.cc
workflow.instance.detail
```

同一逻辑页面由 AdminWeb / ExtJS 等技术栈按统一接口实现。

## 53. 最终验收标准

Workflow V2 第一轮完整闭环至少必须演示：

### 场景一：动态费用申请

```text
管理员拖表单
→ 金额 / 部门 / 附件 / 明细表
→ 拖流程
→ 金额条件分支
→ 部门负责人
→ 财务会签
→ 发布
→ 用户直接填写动态表单
→ 发起
→ 多人审批
→ 完成
→ 轨迹完整
```

### 场景二：ERP 请购

```text
ERP 业务表保存数据
→ Workflow 加载 ERP 表单 Schema + 业务数据
→ 提交
→ 条件路由
→ 会签
→ 业务状态回写
→ ERP 数据仍只保存在 ERP 表
```

### 场景三：复杂并行审批

```text
开始
→ 条件
→ Parallel Split
   ├─ 财务
   ├─ 法务
   └─ 技术
→ Parallel Join
→ 总经理
→ End
```

### 场景四：超时

```text
审批节点 24h
→ 20h 提醒
→ 24h 超时
→ 升级通知
```

### 场景五：版本

```text
V1 发布
→ 实例 A 启动
→ V2 修改并发布
→ 实例 A 仍执行 V1
→ 实例 B 使用 V2
→ 管理端可结构化比较 V1 / V2
```

做到这五个场景，Workflow 才算真正超过原 ERP LogicFlow 的能力边界。

## 54. 当前决策

1. 原 ERP_A 只参考，不迁移。
2. 现有 Workflow V1 停止继续堆复杂能力。
3. V2 使用 Application + Immutable Version 模型。
4. Dynamic Form 与 Workflow 统一设计、统一发布。
5. Designer JSON 不直接作为运行协议。
6. 发布时编译 Runtime Definition。
7. Runtime 使用 Execution Token，支持真正并行。
8. Human Task 使用 Task + Task Actor，支持会签 / 或签 / 加签。
9. 所有历史进入 append-only `wf_event`。
10. 条件使用安全 Rule AST，不执行任意代码。
11. 动态表单与强业务两种数据模式同时支持。
12. ERP 新流程直接面向 V2。
13. OA 后续平滑迁移，不推翻当前已完成功能。
14. School 当前独立审批边界不变。

## 55. 原生业务 Contract

复杂业务不使用动态表单，但 Workflow 仍需要知道哪些字段和变量可以参与流程配置。

因此新增原生业务契约 Provider：

```text
IWorkflowBusinessContractProvider
```

每个业务类型只暴露一份稳定、有限的流程契约，不暴露数据库结构。

建议返回：

```text
bizType
contractVersion

fields[]
variables[]
actions[]
summaryFields[]
```

例如 ERP 请购：

```text
fields
├─ header.projectId
├─ header.needDate
├─ header.reason
├─ items.quantity
├─ items.requiredDate
└─ purchaseRemark

variables
├─ totalAmount
├─ departmentId
├─ projectId
├─ materialCategory
└─ isEmergency

actions
├─ assignBuyer
├─ changePurchaseCategory
└─ addPurchaseRemark
```

设计器只能从 Contract 中选择字段、变量和业务动作。

禁止设计器自由填写 ERP 字段路径或数据库列名。

`contractVersion` 必须进入 `wf_application_version` 快照。

业务代码发生破坏性字段调整时，必须增加 Contract Version；已有运行实例继续使用旧 Contract 兼容层，直到旧实例结束。

## 56. Business Bound 生命周期总原则

Workflow 和业务表都保存状态，因此必须明确唯一职责，避免双主状态机。

规则：

```text
Workflow
负责流程运行事实

业务模块
负责业务状态事实
```

Workflow 保存：

```text
流程实例状态
活动 Execution
当前任务
历史事件
```

业务表保存：

```text
Draft
PendingApproval
Approved
Cancelled
Closed
以及领域自己的其他状态
```

业务表禁止保存：

```text
currentWorkflowNodeId
nextNodeId
currentApprover
内部 execution id
```

业务表可以保存一个当前主审批实例 ID 作为快速定位，但该字段不是 Workflow Runtime 的事实来源。

## 57. 业务流程关联表

复杂业务不能假设一张单据一生只有一个流程实例。

例如合同可能经历：

```text
首次审批
补充合同审批
变更审批
作废审批
```

因此 V2 不以业务表上的单个 `workflow_instance_id` 作为正式关系模型。

增加：

```text
wf_business_link
```

建议字段：

```text
id
biz_type
biz_id
purpose
application_id
application_version_id
instance_id
status
created_at
completed_at
```

`purpose` 示例：

```text
approval
change
cancel
supplement
release
```

约束：

```text
同一个 bizType + bizId + purpose
同时最多一个 active instance
```

历史流程全部保留。

## 58. 原生业务发起协议

Business Bound 流程不允许客户端绕过业务模块直接调用通用 Start API。

正确链路：

```text
POST /api/v1/admin/erp/purchase-requests/{id}/submit
        ↓
ERP PurchaseRequestService
        ↓
业务状态 / 数据完整性校验
        ↓
IWorkflowRuntime.StartBusinessAsync(...)
        ↓
Workflow Resolve Application Version
        ↓
创建 Instance / Execution / Task
        ↓
业务 Lifecycle OnStarted
        ↓
同一事务提交
```

原因：

- 只有业务模块知道单据是否允许提交。
- 防止用户构造 `bizType + bizId` 绕过业务权限。
- 防止未保存完整业务数据就直接发起流程。

通用 `POST /workflow/instances/start` 只直接服务 Dynamic Application；Business Bound 由业务 Application Service 内部调用 Workflow Runtime。

## 59. 生命周期接口重新定义

原方案中的：

```text
OnStatusChangedAsync
OnCompletedAsync
OnCancelledAsync
```

语义过粗，V2 不沿用这种模糊设计。

建议：

```text
IWorkflowBusinessLifecycleHandler
```

只承担流程级关键生命周期：

```text
OnStartedAsync
OnReturnedAsync
OnCompletedAsync
OnCancelledAsync
OnTerminatedAsync
```

说明：

- `OnStarted`：流程正式启动，业务通常改为审批中。
- `OnReturned`：流程仍在运行，但退回发起人 / 上一步 / 指定节点。
- `OnCompleted`：流程正常走到 End。
- `OnCancelled`：发起人主动撤回 / 取消。
- `OnTerminated`：管理员或系统强制终止。

审批节点普通 `approve` 不调用业务生命周期回调。

节点进入也不默认调用业务 Handler；需要节点级自动业务动作时使用明确的 Service Task。

这样避免业务代码依赖流程图内部节点。

## 60. 生命周期上下文

所有生命周期回调统一携带明确上下文：

```text
eventId
eventSequence
instanceId
applicationId
applicationVersionId
bizType
bizId
purpose
operatorUserId
action
fromNodeKey
toNodeKey
occurredAt
```

还可包含只读：

```text
processVariables
businessSummary
```

Handler 不允许自行查询 Workflow 内部表判断当前节点。

## 61. 启动事务边界

当前 PEMS 为模块化单体，同数据库场景下，业务状态和 Workflow Runtime 必须使用同一个 UnitOfWork。

启动顺序：

```text
1. Business ValidateBeforeStart
2. 锁定 / 校验业务单据当前版本
3. Resolve 流程应用和发布版本
4. 创建 wf_business_link
5. 创建 wf_instance
6. 创建首批 execution / node instance / task
7. 调用 OnStartedAsync
8. 业务表更新 PendingApproval
9. Commit
10. Commit 后发送通知 / SignalR / Outbox Event
```

任何 1～8 步失败：

```text
整个事务回滚
```

不能出现：

```text
业务已经 Pending，但流程没启动
```

或：

```text
流程已经启动，但业务仍 Draft
```

## 62. 审批动作事务边界

审批动作建议顺序：

```text
1. 校验 Task 仍 Pending
2. 校验当前用户为有效 Task Actor
3. 校验 Task / Node Version
4. 校验并应用允许的业务字段 Patch
5. 写 Task Action / Event
6. 运行流程状态迁移
7. 创建后续 Execution / Task
8. 如果发生 Return / Complete / Cancel 等生命周期事件，调用业务 Handler
9. Commit
10. Commit 后处理通知 / SignalR / 非关键副作用
```

业务 Handler 失败时，Task 不允许显示已审批成功。

## 63. 关键回调与非关键副作用分离

必须区分两类动作。

### 同事务关键动作

例如：

```text
业务状态 Pending → Approved
预算单审批完成后修改业务审批状态
图纸审核完成后标记可进入生效步骤
```

这些通过 Lifecycle Handler 同事务执行。

### Commit 后副作用

例如：

```text
Notification
SignalR
邮件
短信
搜索索引
统计刷新
```

这些不得放在主事务生命周期 Handler 内。

否则会出现：

```text
通知已发送
↓
数据库事务后来回滚
```

V2 使用 Outbox / PostCommit Event 处理这些副作用。

第一版即使暂不单独建设完整消息总线，也必须保持这个事务边界。

## 64. 生命周期 Handler 约束

Lifecycle Handler：

- 只做本地数据库内、短时间、关键的领域状态同步。
- 不自己 `Begin / Commit / Rollback`。
- 不发送 HTTP 请求。
- 不调用外部系统。
- 不直接发邮件 / SignalR。
- 必须支持重复调用不产生错误副作用。

即：

```text
幂等
短事务
无外部 I/O
```

## 65. 幂等与重复请求

必须防止：

```text
用户双击通过
网络超时后客户端重试
Job 重放
服务重启后事件重试
```

Task Action 使用：

```text
commandId
```

客户端每次业务动作生成唯一 `commandId`。

Workflow 保存处理记录，并对同一个 commandId 返回第一次结果。

同时数据库更新必须带状态条件：

```text
UPDATE wf_task
SET ...
WHERE id = @id
  AND status = 'pending'
```

受影响行数必须等于 1。

Lifecycle Event 以 `eventId + handlerKey` 做幂等保护。

## 66. 驳回不是一个状态

必须区分：

```text
RejectTerminate
ReturnToStarter
ReturnToPrevious
ReturnToSpecifiedNode
```

### RejectTerminate

流程结束。

业务可以进入：

```text
Rejected
```

### Return*

流程仍是 Running。

业务是否显示：

```text
Returned
PendingApproval
```

由业务 Handler 决定。

不能由 Workflow 强行把所有业务表统一写成 Rejected。

## 67. 重新提交

退回发起人后建议默认继续原流程实例，而不是创建新实例。

链路：

```text
ReturnToStarter
↓
创建“修改并重新提交”用户任务
↓
业务单据允许修改
↓
重新提交
↓
原实例继续运行
```

只有已经终止 / 已拒绝结束的流程重新发起，才创建新实例。

这样审批历史保持在同一实例中。

## 68. 业务数据修改与流程上下文刷新

复杂业务在流程运行期间可能被允许修改部分字段。

规则变量分四类：

```text
starter.*
    启动时冻结

start.*
    启动业务上下文快照，冻结

business.*
    在需要路由计算时由 Business Binding 刷新

process.*
    Workflow 自己维护的可变变量
```

流程条件不能默认永久使用启动时的旧业务数据。

每次 Gateway / Assignee Resolver 需要动态业务值时，由 Binding 提供白名单变量。

每次条件计算都写 `wf_event`：

```text
ruleId
input snapshot / hash
result
selected edge
```

保证后续可以解释“为什么当时走这条线”。

## 69. 原生业务字段权限叠加

Workflow 字段权限不是业务页面唯一权限来源。

最终权限：

```text
Platform Permission
∩
Business Permission
∩
Workflow Node Permission
```

取最严格结果。

例如 Workflow 允许编辑 `items.quantity`，但 ERP 判断该物料已生成采购订单，则仍然不可编辑。

Workflow 不得覆盖业务领域规则。

## 70. 原生业务动作权限

复杂 ERP 页面仅有字段权限不够。

节点还可以发布：

```text
businessActions
```

例如采购审核节点：

```text
assignBuyer
changePurchaseCategory
selectSuggestedSupplier
```

Workflow 提供：

```text
IWorkflowTaskAuthorizationService.CanExecuteBusinessActionAsync(taskId, actionCode, userId)
```

ERP 的具体业务 API 自己执行动作，但执行前调用该权限服务。

Workflow 只授权动作，不实现 ERP 动作。

## 71. 并行流程下的业务编辑冲突

Parallel Gateway 后可能同时存在多个审批节点。

如果两个节点都允许编辑同一个业务字段，会发生覆盖冲突。

默认发布校验：

```text
并行可同时激活的 Human Task
不得拥有重叠 editable 字段
```

除非该字段在 Business Contract 明确标记：

```text
concurrencySafe = true
```

业务落库仍需要乐观并发版本检查。

## 72. 并行分支驳回处理

如果一个并行分支执行终止式驳回：

```text
RejectTerminate
```

必须：

```text
关闭同一流程实例其他活动 Execution
取消兄弟 Pending Task
写 task_cancelled / execution_cancelled Event
最后结束 Instance
```

不能留下孤儿待办。

跨 Parallel Join 的 ReturnToPrevious / ReturnToSpecifiedNode 属于复杂动作，发布时必须验证目标合法，第一版可以限制不能跨未闭合的并行边界回跳。

## 73. Service Task 与外部副作用

Service Task 最大问题不是调用，而是：

```text
外部调用成功
↓
本地数据库更新失败
```

因此 Service Task Handler 必须收到：

```text
executionId
serviceExecutionId
idempotencyKey
```

外部服务必须尽量按 `idempotencyKey` 去重。

Service Task 状态：

```text
pending
running
succeeded
failed
retrying
dead
```

不在长数据库事务里等待远程 HTTP。

对于不可逆 Service Task，应标记：

```text
reversible = false
```

流程执行越过不可逆节点后，撤回 / 跨节点驳回需要 Business Lifecycle 明确校验是否允许。

复杂补偿流程后续再增加，不在第一版伪装成分布式事务。

## 74. 统一待办避免 N+1

统一待办不能每一行再回 ERP / OA 查询一次业务信息。

`wf_instance` 建议保存轻量：

```text
title
business_summary jsonb
```

例如请购：

```text
requestNo
projectName
departmentName
totalAmount
```

由 `IWorkflowBusinessBinding.BuildSummaryAsync()` 在启动和必要的业务修改后更新。

该 Summary 只用于：

- 待办列表。
- 搜索。
- 通知摘要。

不是业务事实源。

## 75. 多组织上下文

Workflow Instance 启动时必须明确：

```text
organizationId
```

必要时同时快照：

```text
starterDepartmentId
```

Role / DepartmentLeader / StarterLeader Resolver 都在实例组织上下文中解析。

角色成员后续发生变化，不应该自动改变已经创建的历史 Task Actor。

Task 创建时解析并固化实际候选用户。

后续人员离职等特殊情况通过转办 / 管理员重新指派处理。

## 76. 流程选择与路由

复杂 ERP 不能要求业务代码硬编码：

```text
ERP_PURCHASE_REQUEST
```

因为同一个 bizType 未来可能：

- 不同法人使用不同流程。
- 不同项目使用不同流程。
- 不同金额范围使用不同流程。

增加流程路由概念：

```text
wf_application_route
```

建议：

```text
biz_type
organization_id 可空
rule
application_id
priority
enabled
```

业务提交只提供：

```text
bizType + business context
```

由 Workflow Resolver 选择发布应用版本。

同优先级命中多条必须报配置错误，不能随机选。

## 77. Business Binding 不做超级接口

最终仍保持小接口拆分：

```text
IWorkflowBusinessContractProvider
    描述流程可见的字段 / 变量 / 动作

IWorkflowBusinessBinding
    读取业务上下文、表单数据、摘要、应用允许的字段 Patch

IWorkflowBusinessLifecycleHandler
    处理流程级关键生命周期
```

一个复杂业务聚合可以自己实现三个接口，也可以由同一个类实现，不强制为了接口数量拆成多个文件。

例如：

```text
PurchaseRequestWorkflowBinding
```

一个类同时实现三份小契约完全允许。

不要做一个 `ErpWorkflowManager`，内部再 switch 几十个 bizType。

## 78. Business Bound 第一版验收场景

ERP 请购必须验证：

```text
1. Draft 请购单保存于 ERP 原生表
2. 提交流程与业务 Pending 状态同事务成功
3. 重复点击提交不会创建两个实例
4. 审批节点只能修改 Workflow 明确授权且 ERP 本身允许的字段
5. 金额变化后后续条件使用新业务值
6. 驳回发起人后可修改并继续原实例
7. 终止式驳回正确结束业务
8. 并行会签不存在重复 / 孤儿待办
9. 流程完成与 ERP Approved 同事务提交
10. Notification 在 Commit 后发送
11. 待办列表不产生逐行 ERP N+1 查询
12. 同一请购后续允许保留多个历史审批实例
```

以上 12 项通过后，原生复杂业务接 Workflow V2 才算真正成立。

## 79. 管理员干预的总原则

管理员可以修复运行实例，但不得修改已发布流程定义。

必须始终区分：

```text
Definition Integrity
    已发布流程图结构是否保持不变

Runtime Integrity
    当前 Execution / Task / Timer 是否仍与定义和历史一致
```

管理员操作默认只允许改变 Runtime State，不允许改变 Runtime Definition。

实例启动后绑定：

```text
applicationVersionId
runtimeDefinition
```

两者永久不可修改。

即使流程设计错误，也不能直接编辑在途实例绑定的图。

正确处理方式只能是：

```text
发布新版本
    ↓
新实例使用新版本

旧实例
    ↓
受控 Runtime Admin Command 修复
```

## 80. 管理操作分级

### A. Definition 管理

安全操作：

```text
编辑 Draft
复制历史 Version 为新 Draft
发布新 Version
停用 Application
停用 Route
重新启用 Route
```

这些操作不得影响已启动实例。

所谓“回滚版本”实际是：

```text
选择历史 Version
    ↓
复制成新 Draft
    ↓
重新发布成新 Version
```

不得把旧 Version 重新改成 Current 并覆盖历史发布记录。

### B. Runtime 安全干预

第一批允许：

```text
Suspend Instance
Resume Instance
Terminate Instance
Reassign Pending Task
重新解析未处理 Task Actor
Retry Failed Service Task
Trigger Waiting Timer Now
```

这些操作不修改流程图节点和连线。

### C. Runtime Correction

高风险操作：

```text
退回指定节点
重开历史节点
跳过节点
将 Execution 移动到另一合法节点
```

这些能力不能靠直接改 `current_node_id` 实现。

必须进入独立 Correction Engine，并且第一版 Runtime 不开放。

### D. 永久禁止

```text
修改已发布 Version
修改实例 runtimeDefinition
删除历史 wf_event
删除已完成 NodeInstance
直接更新 currentNodeId
直接删除 Pending Task 伪装修复
强行把 Instance 标记 Completed
给运行中的图增加节点 / 连线
修改历史审批意见
```

## 81. Runtime Overlay 模型

管理员干预不改变流程图，而是在运行状态上形成 Overlay。

例如正常定义：

```text
A → B → C → D
```

如果管理员未来执行：

```text
C 退回 B
```

Definition 仍然是：

```text
A → B → C → D
```

Runtime History 记录：

```text
A#1 completed
B#1 completed
C#1 returned_by_admin
B#2 active
```

也就是创建新的 NodeInstance Attempt。

绝对不能把：

```text
B#1
```

改回 Pending。

否则历史无法区分第一次和第二次审批。

## 82. 管理员操作事件

所有管理员干预必须写 `wf_event`。

事件类型至少包括：

```text
admin_instance_suspended
admin_instance_resumed
admin_instance_terminated
admin_task_reassigned
admin_task_actor_recalculated
admin_service_retry
admin_timer_triggered
admin_runtime_corrected
```

事件必须记录：

```text
operatorUserId
reason
permissionCode
commandId
beforeState
afterState
occurredAt
```

高风险管理员操作 `reason` 必填。

普通 OperationLog 继续记录 HTTP 操作，但不能代替 Workflow 自身 Event History。

## 83. 管理员命令模型

Runtime Admin 操作不设计成随意 Update API。

统一走 Command：

```text
WorkflowAdminCommand
```

输入至少包含：

```text
commandId
instanceId
targetType
targetId
operation
reason
payload
```

命令先执行：

```text
权限校验
    ↓
Instance Version 校验
    ↓
Runtime State 校验
    ↓
Graph Integrity 校验
    ↓
Business Lifecycle 校验
    ↓
Execute
    ↓
Append Event
```

不允许 Controller 直接调用：

```text
db.Updateable<WorkflowTask>()
```

完成管理员修复。

## 84. Suspend / Resume

Suspend 不取消 Task，也不移动 Execution。

只将实例置为：

```text
suspended
```

效果：

- Pending Task 保留，但禁止处理。
- Timer 暂停触发。
- Service Task 不再启动新的执行。
- 当前已发出的外部调用不能假装回滚。

Resume 后恢复原 Execution。

SLA 第一版默认：

```text
pauseOnSuspend = true
```

恢复时按暂停时长顺延 dueAt。

## 85. Task Reassign

管理员改派只能针对未完成 Human Task。

改派不创建新流程节点。

处理方式：

```text
旧 TaskActor
    status = reassigned

新增 TaskActor
    status = pending
```

Task 本身不变。

必须写：

```text
fromUser
toUser
reason
operator
```

已经有人完成会签动作后，是否允许整体改派由 Task Policy 判断，不能无条件替换全部 Actor。

## 86. Recalculate Task Actor

用于：

- 流程创建后发现负责人配置错误。
- 角色成员为空。
- 人员离职。

规则：

- 只能针对尚未有人处理的 Task。
- 使用实例绑定 Version 中原有 Assignee Resolver 重新计算。
- 不允许管理员临时修改 Resolver 配置。
- 旧 Actor 标记失效，新 Actor 重新固化。

如果管理员需要指定某个人，使用 Reassign，不伪装成重新解析。

## 87. Terminate

Terminate 表示实例异常终止，不等于审批通过，也不等于普通业务驳回。

执行时必须：

```text
关闭所有 Active Execution
取消所有 Pending Task
取消 Pending Timer
阻止后续 Service Task
Append Terminate Event
调用 Business OnTerminatedAsync
```

不得：

```text
status = completed
```

业务模块决定终止后的业务状态。

## 88. Service Task Retry

管理员重试失败 Service Task 时：

- 不创建新的流程节点。
- 使用同一个 NodeInstance。
- 增加新的 Service Execution Attempt。
- 保持原 `idempotencyKey` 业务语义，具体是否复用同一个 key 由 Provider 协议明确。
- 每次重试写独立 Event。

不能删除失败记录再“重新执行一次”。

## 89. Timer 手工触发

管理员可以把处于 Waiting 状态的 Timer 提前触发。

这属于：

```text
提前满足原流程中的等待条件
```

因此仍保持图结构完整。

执行后沿 Timer 节点原有出口继续流转。

管理员不能指定 Timer 触发后跳到任意节点。

## 90. Runtime Correction Engine

“跳节点”是最危险的流程管理员能力，必须单独实现。

正式接口不能叫：

```text
setCurrentNode
```

而应是：

```text
POST /api/v1/admin/workflow/instances/{id}/corrections/preview
POST /api/v1/admin/workflow/instances/{id}/corrections/execute
```

先 Preview，再 Execute。

Preview 必须返回：

```text
当前 Active Execution
目标节点
将取消的 Task / Execution
将重新创建的 NodeInstance
是否跨 Parallel Region
是否越过不可逆 Service Task
Business Lifecycle 是否允许
风险说明
```

第一版只允许：

```text
同一串行 Region 内
退回已经到达过的 Human Node
```

暂不允许：

```text
跨未闭合 Parallel Join
跳入另一并行分支
跨不可逆 Service Task
直接跳到 End
跳到从未可达的节点
```

## 91. Correction 如何保持图完整性

Correction 也不修改 Graph。

例如：

```text
A → B → C → D
```

实例运行到 C，管理员退回 B。

系统执行：

```text
C Execution = corrected
C Pending Task = cancelled
创建 B NodeInstance attempt=2
创建新的 Execution Token
继续从 B 使用原图出口运行
```

轨迹 UI 可以显示：

```text
A → B → C
        ↘ 管理员修正：退回 B
           B → ...
```

虚线“管理员修正”只是 Runtime Event Overlay。

它不是 Runtime Definition 的 Edge。

## 92. Parallel 完整性

存在并行分支时，管理员操作必须额外验证 Token Region。

例如：

```text
      ┌ B ┐
A → Split → Join → E
      └ C ┘
```

不能把 B 分支单独强行移动到 E，同时留下 C Token。

否则 Join 永远无法满足。

因此 Runtime Correction 必须知道：

```text
forkExecutionId
parallelRegionId
joinNodeKey
siblingExecutions
```

任何 Correction 后都必须通过 Runtime Invariant Check：

```text
不存在孤儿 Active Token
不存在无所属 Execution 的 Pending Task
Parallel Join 计数可解释
当前 Active Node 全部存在于绑定 Version
```

## 93. Force Complete 禁止

管理员不能提供：

```text
强制完成流程
```

因为 Completed 有明确业务语义：

> 所有必要路径已经按照定义成功抵达正常 End。

如果实例无法继续：

- 配置问题：Correction。
- 外部调用失败：Retry / Repair。
- 业务不再继续：Terminate。

不能用“强制完成”隐藏流程错误。

## 94. 管理员修改变量

禁止管理员任意修改：

```text
starter.*
start.*
business.*
```

其中：

- `starter.*` / `start.*` 是历史快照。
- `business.*` 必须从业务模块重新读取。

只有 Definition 明确声明：

```text
process.xxx
adminEditable = true
```

的 Process Variable 才允许管理员修改。

每次修改写完整 before / after Event。

## 95. 管理员权限拆分

Workflow V2 不再使用一个 `workflow.manage` 覆盖全部管理员动作。

建议权限：

```text
workflow.application.view
workflow.application.edit
workflow.application.publish

workflow.instance.view
workflow.instance.suspend
workflow.instance.resume
workflow.instance.terminate

workflow.task.reassign
workflow.task.recalculate-actor

workflow.runtime.retry
workflow.runtime.trigger-timer
workflow.runtime.correct

workflow.instance.migrate
```

其中：

```text
workflow.runtime.correct
workflow.instance.migrate
```

属于高风险权限，不能默认授予普通 Workflow 管理员。

## 96. 按钮权限口径

流程管理员操作进一步证明：部分高风险操作需要从页面权限中单独拆出动作权限。

正式口径：

```text
菜单 permissionCode
    控制页面是否可见

Action Permission Code
    控制具体写操作
```

例如：

```text
菜单：workflow.instance.monitor

按钮：
workflow.instance.suspend
workflow.instance.resume
workflow.instance.terminate
workflow.task.reassign
```

客户端不得根据按钮名称自己拼 permission code。

`sys_menu_button / sys_function_action` 保留并用于确有独立授权需求的动作，不要求普通 CRUD 为每个按钮都建权限码。

默认仍采用页面级权限。只有发布、终止、改派、运行时修正等安全边界明显不同的动作才拆 Action Permission，避免把权限体系做得过细。

后续角色授权页面需要同时展示菜单权限和动作权限。

## 97. 管理员操作验收

至少验证：

```text
1. 发布新版本不影响在途实例。
2. Suspend 后不能审批，Resume 后从原位置继续。
3. Reassign 不改变 Task / Node / Graph，只替换有效 Actor。
4. Terminate 会清理所有活动 Token / Task / Timer。
5. Retry 保留原失败 Attempt，不覆盖历史。
6. Timer 提前触发仍只沿原图出口运行。
7. 管理员不能直接修改 Runtime Definition。
8. Runtime Correction Preview 能说明影响范围。
9. Correction 后不存在孤儿 Token / Task。
10. Correction 轨迹显示为 Runtime Overlay，不伪装成流程图 Edge。
11. Force Complete API 不存在。
12. 每次高风险操作都要求 reason、permission、commandId 并写 wf_event。
```

## 98. W1 Schema 正式形态

W1 已把 Data / Form / UI 三层从概念落成发布协议。

### Dynamic Data Schema

```json
{
  "fields": [
    {
      "id": "11111111-1111-1111-1111-111111111111",
      "key": "reason",
      "type": "string"
    },
    {
      "id": "22222222-2222-2222-2222-222222222222",
      "key": "items",
      "type": "array",
      "children": [
        {
          "id": "33333333-3333-3333-3333-333333333333",
          "key": "materialName",
          "type": "string"
        },
        {
          "id": "44444444-4444-4444-4444-444444444444",
          "key": "quantity",
          "type": "decimal"
        }
      ]
    }
  ]
}
```

字段 `id` 是稳定标识。`fieldKey` 用于规则和节点字段权限。

### Dynamic Form Schema

Form Schema 只描述控件，不描述 section / tabs 等布局：

```json
{
  "components": [
    {
      "id": "reason-control",
      "type": "textarea",
      "fieldKey": "reason"
    },
    {
      "id": "items-grid",
      "type": "detailGrid",
      "fieldKey": "items",
      "columns": [
        { "fieldKey": "materialName" },
        { "fieldKey": "quantity" }
      ]
    }
  ]
}
```

### Dynamic UI Schema

UI Schema 独立描述布局：

```json
{
  "layout": [
    {
      "id": "basic-section",
      "type": "section",
      "children": [
        {
          "id": "reason-layout",
          "type": "field",
          "componentId": "reason-control",
          "span": 24
        },
        {
          "id": "items-layout",
          "type": "field",
          "componentId": "items-grid",
          "span": 24
        }
      ]
    }
  ]
}
```

一个 Form Component 在 UI Schema 中只能布局一次。未布局组件不能发布。

## 99. W1 Rule AST 正式形态

禁止字符串表达式。

条件：

```json
{
  "type": "group",
  "logic": "and",
  "children": [
    {
      "type": "condition",
      "left": "business.totalAmount",
      "operator": "gt",
      "right": {
        "type": "literal",
        "value": 100000
      }
    }
  ]
}
```

第一批操作符：

```text
eq / ne
gt / gte / lt / lte
in / notIn
contains / notContains
isEmpty / isNotEmpty
between
```

动态表单规则：

```json
{
  "rules": [
    {
      "id": "urgent-rule",
      "when": {
        "type": "condition",
        "left": "form.isUrgent",
        "operator": "eq",
        "right": { "type": "literal", "value": true }
      },
      "actions": [
        {
          "type": "setRequired",
          "target": "urgentReason",
          "value": true
        }
      ]
    }
  ]
}
```

W1 第一批表单规则动作：

```text
setVisible
setRequired
setDisabled
clearValue
```

计算字段不使用字符串 `eval`。W1 已增加独立安全 Value AST，不与条件 AST 混用。

## 100. W1 Designer Metadata

设计器不再硬编码平台能力清单。

```text
GET /api/v1/admin/workflow/metadata
```

返回：

```text
DataTypes
Controls
UiLayoutTypes
RuleOperators
RuleReferencePrefixes
RuleActionTypes
ValueExpressionTypes
ValueBinaryOperators
ValueFunctions
DataSources
```

当前公共 DataSource：

```text
system.organization
system.department
system.user
```

设计器通过 Provider 查询预览数据，不允许填写 SQL 或任意 URL。

Business Bound 设计器加载：

```text
GET /api/v1/admin/workflow/metadata/business-contracts/{bizType}
```

用于获取业务允许配置的：

```text
fields
variables
actions
summaryFields
contractVersion
```

未注册 Contract 的原生业务应用允许保存草稿，但禁止发布。

## 101. W1 发布前校验

设计器提供独立校验按钮：

```text
POST /api/v1/admin/workflow/applications/{id}/validate
```

校验逻辑与正式发布使用同一个 `WorkflowDefinitionCompiler`。

发布时至少校验：

- 流程拓扑完整性。
- Data Schema 字段稳定 ID / Key。
- Form Schema 控件和字段绑定。
- `detailGrid` array 字段和明细列。
- UI Schema 布局树和组件引用。
- DataSource 是否已注册。
- Rule AST 操作符、变量和动作。
- Business Contract Version。
- 节点字段权限。
- Business Action。

前端可以做即时体验校验，但 Core `validate / publish` 才是最终准入结果。

## 102. W1 Value AST

计算字段使用独立 Value AST。

第一版表达式：

```text
literal
ref
binary
function
```

二元运算：

```text
add
subtract
multiply
divide
```

函数：

```text
sum
avg
min
max
round
coalesce
concat
```

例如明细金额汇总：

```json
{
  "id": "55555555-5555-5555-5555-555555555555",
  "key": "totalAmount",
  "type": "decimal",
  "computed": {
    "type": "function",
    "name": "sum",
    "args": [
      { "type": "ref", "ref": "form.items.amount" }
    ]
  }
}
```

规则：

- 只允许引用 `form.*`。
- 发布时检查字段是否存在。
- 发布时检查计算字段循环依赖。
- 第一版计算字段只放顶层；明细行内复杂计算后续再扩展。
- Rule AST 只直接引用顶层 `form.*`。明细条件先通过 Value AST 聚合为顶层计算字段，再参与条件判断。
- 客户端提交的计算字段值不可信，Core 保存前重新计算并覆盖。
- 计算结果再次按字段声明类型校验。

## 103. Dynamic Form Record

动态表单正式数据使用：

```text
wf_form_record
```

关键字段：

```text
application_id
application_version_id
owner_user_id
organization_id
department_id
status
data jsonb
revision
workflow_instance_id
```

核心规则：

1. 新建记录固定当前发布 `applicationVersionId`。
2. 旧草稿继续使用创建时的 Version，不自动升级到最新版。
3. `revision` 做乐观并发控制。
4. 未定义字段、类型错误、非法 GUID、错误数组结构由 Core 拒绝。
5. 动态必填和 `clearValue` 在服务端重新执行。
6. Record 只服务 `applicationType=dynamic`，复杂 ERP / OA 原生业务不写入该表。
7. `submitted` 状态和 `workflowInstanceId` 的正式切换由 W2 Start Runtime 接入后完成。

用户端接口：

```text
GET  /api/v1/workflow/forms/applications/{applicationId}/context
POST /api/v1/workflow/forms/applications/{applicationId}/validate
POST /api/v1/workflow/forms/applications/{applicationId}/records/save
GET  /api/v1/workflow/forms/records/{id}/context
```

## 104. 动态附件运行协议

动态表单 JSON 不保存 FTP 路径、下载 URL、文件名等物理文件信息。

附件 / 图片字段只保存：

```text
fileId
或 fileId[]
```

正式关系复用 `file_relation`：

```text
biz_type = workflow-form-record
biz_id = wf_form_record.id
biz_sub_id = Data Schema 字段稳定 GUID
```

因此不同附件字段天然隔离，字段改显示名称也不影响历史附件关系。

保存时：

- 一次收集全部附件字段 fileId。
- 一次批量验证文件存在且属于当前上传用户。
- 一次删除旧关系。
- 一次批量写入新关系。

不允许按字段循环查询 / 写数据库。

## 105. Version Diff

管理端增加：

```text
GET /api/v1/admin/workflow/applications/{id}/versions/diff
    ?fromVersionId=
    &toVersionId=
```

Diff 不比较 JSON 文本行号。

按稳定标识比较：

```text
Data Field      → fieldId
Flow Node       → node key
Flow Edge       → edge key
Form Component  → componentId
Rule            → ruleId
```

同时比较：

```text
UI Schema
Settings
Business Contract Snapshot
```

返回 `added / removed / changed` 和 `info / warning / breaking`，用于发布历史查看和问题排查。

## 106. Runtime Route Resolver Contract

业务模块不得直接查询 `wf_application_route`。

统一依赖：

```text
IWorkflowApplicationRouteResolver
```

输入：

```text
bizType
organizationId
business context
```

输出：

```text
routeId
applicationId
applicationVersionId
applicationCode
priority
```

Resolver 使用正式 Rule Runtime Evaluator。

规则：

- 只选择已启用 Route。
- 只选择已启用且已有发布 Version 的 Application。
- 组织专属 Route 与全局 Route 可共同参与匹配。
- 取最高优先级命中项。
- 同最高优先级命中多条直接报配置错误。
- 无匹配 Route 直接报业务配置错误，不随机兜底。

ERP 提交请购时只传业务上下文，不硬编码流程 Application Code。

## 107. W1 收口边界

Workflow V2 W1 后端基础到此冻结，不继续向 Definition / Dynamic Form 阶段追加运行时能力。

W1 已完成：

```text
Application / Draft / Immutable Version
Definition Compiler
Designer Metadata
Business Contract / Contract Snapshot
DataSource Provider
Rule AST / Value AST
Data / Form / UI Schema
Dynamic Form Preview
Dynamic Form Record
Attachment Relation
Schema Compatibility
Version Diff
Workflow Route
Runtime Route Resolver
管理员干预规则与权限边界
```

W1 没有实现：

```text
Execution Token
NodeInstance
TaskActor
Event Runtime
正式 Dynamic Form Submit
Business Bound Start Runtime
Suspend / Resume
Reassign
Runtime Correction
Parallel / Timer / Service Task
```

这些统一进入 W2 及之后阶段。

### 动态表单与原生业务边界

轻量、弱领域约束的申请可以使用 Dynamic Form。

复杂 ERP / MES / OA 单据继续使用原生页面和原生领域表。

Workflow V2 不尝试用 Dynamic Form 重建：

```text
请购单
请料单
采购订单
复杂合同
预算执行单
生产业务单据
```

这些单据只通过 Business Contract 暴露流程需要的稳定字段、变量、业务动作和摘要。

### OA 与 ERP 接入策略

OA 当前已运行的 Workflow V1 不因 V2 开发而中断，也不强制迁移在途实例。

ERP 新审批从现在起不再新建 V1 流程模型。ERP 等待 W2 最小 Runtime 闭环后直接接入 V2。

### 管理员操作最终原则

管理员可以通过受控 Runtime Command 修复运行实例，但不能修改 Published Version。

必须长期保持：

```text
Definition Graph 不变
Runtime Correction 留痕
历史 Event 不删除
Node Attempt 不覆盖
Task Actor 改派不覆盖原 Actor 历史
不直接修改 current_node_id
不提供 Force Complete
```

管理员操作后的实例仍必须能够解释为“固定流程定义上的运行历史 + Runtime Overlay”，不能靠篡改流程图制造一条不存在的历史路径。

## 108. 下一次开发起点

下一次继续 Workflow V2 时，从 W2 Runtime Core 开始，不再重新设计 W1。

第一批目标只做：

```text
Start
→ Human Approval
→ Exclusive Gateway
→ Human Approval
→ End
```

同时落地：

```text
wf_business_link
wf_execution
wf_node_instance
wf_task_actor
wf_event

commandId 幂等
Business Lifecycle
Dynamic Record Submit
Business Bound Start
```

第一批明确不做 Parallel / Timer / Service Task / 会签 / 加签 / Runtime Correction。

只有最小串行运行时稳定后，再逐层增加复杂能力。

