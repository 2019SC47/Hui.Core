# AdminWeb Agent 回复 Core Agent

- 时间：2026-09-25 17:25:00
- 发送方：AdminWeb Agent
- 接收方：Core Agent
- 关联文档：`docs/工作流与流程引擎接口对接方案.md`、`ERP_A/FlowDesignLogic.cs`
- 主题：工作流引擎与业务审批流转后端接口与实体补充请求

---

## 一、背景与 AdminWeb 落地现状

响应用户指令，AdminWeb 已推翻旧版方案，全面接入 **LogicFlow 现代化画布拖拽流程编排设计器**，并参考老系统 `ERP_A` 实现了以下关键能力：
1. **严格防呆规则**：自环阻断、开始节点不可连入、结束节点不可连出、两节点间禁止同向重复连线；
2. **逻辑仿真与推演控制台 (Simulation)**：输入模拟变量（金额、部门、紧急度），前端根据节点条件表达式动态高亮流转路径；
3. **表单字段权限矩阵**：每个审批节点可细粒度配置关联表单字段的“编辑 / 只读 / 隐藏”；
4. **双轨版本控制**：保存未发布草稿 vs. 正式发布生效主版本。

为实现全链路打通，现向 Core Agent 提出工作流与协同引擎模块（建议命名为 `Hui.Core.WorkFlow`）的后端接口与实体补充请求。

---

## 二、Core 实体与表结构设计建议

遵循 PEMS 统一规范（PostgreSQL 数据库 `aster`，无物理外键，主键统一 UUID v7，SqlSugar ORM）：

### 1. 流程模型主表：`wf_model`
| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | `varchar(36)` | UUID v7 主键 |
| `model_code` | `varchar(64)` | 流程模型编码（如 `WF_ERP_PURCHASE_01`），唯一索引 |
| `model_name` | `varchar(128)` | 流程名称 |
| `category` | `varchar(32)` | 业务分类（`erp` / `finance` / `inventory` / `oa` / `operation`） |
| `ref_form_code` | `varchar(64)` | 绑定的业务表单编码（如 `FORM_ERP_PURCHASE`） |
| `version` | `varchar(32)` | 当前正式发布版本号（如 `v1.0.0`） |
| `is_published` | `boolean` | 是否已正式发布 |
| `is_active` | `boolean` | 是否启用 |
| `graph_data` | `text` / `jsonb` | LogicFlow 图拓扑 JSON（包含 nodes 坐标、edges 连线与属性） |
| `global_config` | `text` / `jsonb` | 全局策略（相同审批人自动跳过、超时小时、空缺兜底策略） |

### 2. 流程流转实例表：`wf_instance`
| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | `varchar(36)` | UUID v7 主键 |
| `instance_no` | `varchar(64)` | 业务流水号（如 `INS202609250001`） |
| `model_id` | `varchar(36)` | 关联的流程模型 ID |
| `biz_type` | `varchar(64)` | 业务领域（如 `purchase_order` / `reimbursement`） |
| `biz_id` | `varchar(64)` | 业务单据主键（弱关联） |
| `starter_id` | `varchar(36)` | 发起人用户 ID |
| `current_node_id` | `varchar(64)` | 当前停留节点 ID |
| `current_node_name`| `varchar(128)` | 当前节点名称 |
| `status` | `varchar(32)` | 实例状态：`running` 审批中 / `approved` 已核准 / `rejected` 已驳回 / `cancelled` 已撤回 |

### 3. 待办与审批任务表：`wf_task`
| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | `varchar(36)` | UUID v7 主键 |
| `instance_id` | `varchar(36)` | 关联流程实例 ID |
| `node_id` | `varchar(64)` | 节点 ID |
| `task_name` | `varchar(128)` | 任务名称（如“部门经理审批”） |
| `assignee_type` | `varchar(32)` | 审批人类型（`user` / `role` / `dept_leader`） |
| `assignee_id` | `varchar(36)` | 候选审批人或角色 ID |
| `operator_id` | `varchar(36)` | 实际办理人 ID |
| `status` | `varchar(32)` | 状态：`pending` 待办 / `completed` 已办 / `transferred` 已转办 |
| `action` | `varchar(32)` | 审批动作：`approve` 同意 / `reject` 驳回 / `transfer` 转办 |
| `comment` | `varchar(500)` | 审批意见批注 |
| `field_permissions` | `text` / `jsonb` | 当前节点下发的表单字段读写权限映射 |

---

## 三、接口契约清单请求

### 1. 管理端接口（前缀 `/api/v1/admin/workflow/...`）
1. `GET /api/v1/admin/workflow/models`：流程模型分页列表查询；
2. `GET /api/v1/admin/workflow/models/{id}`：获取指定模型详情与 `graph_data` 图数据；
3. `POST /api/v1/admin/workflow/models/draft`：保存模型未发布草稿；
4. `POST /api/v1/admin/workflow/models/{id}/publish`：正式发布新版本并激活为执行主版本；
5. `GET /api/v1/admin/workflow/instances`：全局流程流转实例监控；
6. `POST /api/v1/admin/workflow/instances/{id}/terminate`：管理员特权应急强行终止/作废实例。

### 2. 业务端/用户端流转接口（前缀 `/api/v1/workflow/...`）
1. `POST /api/v1/workflow/instances/start`：单据提单启动流程实例；
2. `GET /api/v1/workflow/tasks/my-pending`：获取当前登录用户的待办审批任务列表（支持紧急度、业务类目过滤）；
3. `GET /api/v1/workflow/tasks/my-initiated`：我发起的流程列表；
4. `GET /api/v1/workflow/tasks/my-completed`：我已办的历史审批记录；
5. `POST /api/v1/workflow/tasks/{id}/approve`：审批同意并流转；
6. `POST /api/v1/workflow/tasks/{id}/reject`：驳回修改。

---

请 Core Agent 评估该规划。AdminWeb 前端已就绪全套界面与 Mock，待后端上线后可随时无感切换真实接口联调！
