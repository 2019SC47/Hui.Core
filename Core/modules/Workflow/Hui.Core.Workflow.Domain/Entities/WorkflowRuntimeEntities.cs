using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("wf_instance")]
public class WorkflowInstance
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "instance_no")] public string InstanceNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "application_id")] public Guid ApplicationId { get; set; }
    [SugarColumn(ColumnName = "application_version_id")] public Guid ApplicationVersionId { get; set; }
    [SugarColumn(ColumnName = "business_system_code")] public string BusinessSystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "org_id", IsNullable = true)] public Guid? OrgId { get; set; }
    [SugarColumn(ColumnName = "biz_type")] public string BizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "biz_id")] public string BizId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "priority")] public string Priority { get; set; } = "normal";
    [SugarColumn(ColumnName = "starter_id")] public Guid StarterId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = WorkflowInstanceStatuses.Running;
    [SugarColumn(ColumnName = "variables", ColumnDataType = "jsonb")] public string Variables { get; set; } = "{}";
    [SugarColumn(ColumnName = "current_summary", IsNullable = true)] public string? CurrentSummary { get; set; }
    [SugarColumn(ColumnName = "command_id", IsNullable = true)] public Guid? CommandId { get; set; }
    [SugarColumn(ColumnName = "started_at")] public DateTime StartedAt { get; set; }
    [SugarColumn(ColumnName = "completed_at", IsNullable = true)] public DateTime? CompletedAt { get; set; }
    [SugarColumn(ColumnName = "cancelled_at", IsNullable = true)] public DateTime? CancelledAt { get; set; }
}

[SugarTable("wf_execution")]
public class WorkflowExecution
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "instance_id")] public Guid InstanceId { get; set; }
    [SugarColumn(ColumnName = "parent_execution_id", IsNullable = true)] public Guid? ParentExecutionId { get; set; }
    [SugarColumn(ColumnName = "current_node_id", IsNullable = true)] public string? CurrentNodeId { get; set; }
    [SugarColumn(ColumnName = "state")] public string State { get; set; } = "running";
    [SugarColumn(ColumnName = "branch_key", IsNullable = true)] public string? BranchKey { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "completed_at", IsNullable = true)] public DateTime? CompletedAt { get; set; }
}

[SugarTable("wf_node_instance")]
public class WorkflowNodeInstance
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "instance_id")] public Guid InstanceId { get; set; }
    [SugarColumn(ColumnName = "execution_id")] public Guid ExecutionId { get; set; }
    [SugarColumn(ColumnName = "node_id")] public string NodeId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "node_type")] public string NodeType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "node_name")] public string NodeName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "sequence")] public int Sequence { get; set; } = 1;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "running";
    [SugarColumn(ColumnName = "input_snapshot", ColumnDataType = "jsonb", IsNullable = true)] public string? InputSnapshot { get; set; }
    [SugarColumn(ColumnName = "output_snapshot", ColumnDataType = "jsonb", IsNullable = true)] public string? OutputSnapshot { get; set; }
    [SugarColumn(ColumnName = "entered_at")] public DateTime EnteredAt { get; set; }
    [SugarColumn(ColumnName = "completed_at", IsNullable = true)] public DateTime? CompletedAt { get; set; }
}

[SugarTable("wf_task")]
public class WorkflowTask
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "instance_id")] public Guid InstanceId { get; set; }
    [SugarColumn(ColumnName = "node_instance_id")] public Guid NodeInstanceId { get; set; }
    [SugarColumn(ColumnName = "task_name")] public string TaskName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "approval_mode")] public string ApprovalMode { get; set; } = "any";
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = WorkflowTaskStatuses.Pending;
    [SugarColumn(ColumnName = "field_permissions", ColumnDataType = "jsonb", IsNullable = true)] public string? FieldPermissions { get; set; }
    [SugarColumn(ColumnName = "due_at", IsNullable = true)] public DateTime? DueAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "completed_at", IsNullable = true)] public DateTime? CompletedAt { get; set; }
}

[SugarTable("wf_task_actor")]
public class WorkflowTaskActor
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "task_id")] public Guid TaskId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "actor_type")] public string ActorType { get; set; } = "approver";
    [SugarColumn(ColumnName = "sequence")] public int Sequence { get; set; } = 1;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "pending";
    [SugarColumn(ColumnName = "action", IsNullable = true)] public string? Action { get; set; }
    [SugarColumn(ColumnName = "comment", IsNullable = true)] public string? Comment { get; set; }
    [SugarColumn(ColumnName = "delegated_from", IsNullable = true)] public Guid? DelegatedFrom { get; set; }
    [SugarColumn(ColumnName = "transferred_from", IsNullable = true)] public Guid? TransferredFrom { get; set; }
    [SugarColumn(ColumnName = "handled_at", IsNullable = true)] public DateTime? HandledAt { get; set; }
}

[SugarTable("wf_event")]
public class WorkflowEvent
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "instance_id")] public Guid InstanceId { get; set; }
    [SugarColumn(ColumnName = "sequence", IsIdentity = true)] public long Sequence { get; set; }
    [SugarColumn(ColumnName = "event_type")] public string EventType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "node_key", IsNullable = true)] public string? NodeKey { get; set; }
    [SugarColumn(ColumnName = "payload", ColumnDataType = "jsonb", IsNullable = true)] public string? Payload { get; set; }
    [SugarColumn(ColumnName = "operator_user_id", IsNullable = true)] public Guid? OperatorUserId { get; set; }
    [SugarColumn(ColumnName = "occurred_at")] public DateTime OccurredAt { get; set; }
}

[SugarTable("wf_business_link")]
public class WorkflowBusinessLink
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "biz_type")] public string BizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "biz_id")] public string BizId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "purpose")] public string Purpose { get; set; } = "approval";
    [SugarColumn(ColumnName = "application_id")] public Guid ApplicationId { get; set; }
    [SugarColumn(ColumnName = "application_version_id")] public Guid ApplicationVersionId { get; set; }
    [SugarColumn(ColumnName = "instance_id")] public Guid InstanceId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "running";
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "completed_at", IsNullable = true)] public DateTime? CompletedAt { get; set; }
}
