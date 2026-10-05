using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("sys_work_item")]
public class WorkItemIndex
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "source")] public string Source { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "source_item_id")] public string SourceItemId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "org_id", IsNullable = true)] public Guid? OrgId { get; set; }
    [SugarColumn(ColumnName = "business_system_code")] public string BusinessSystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "required_permission_code", IsNullable = true)] public string? RequiredPermissionCode { get; set; }
    [SugarColumn(ColumnName = "biz_type")] public string BizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "biz_id")] public string BizId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "context_type", IsNullable = true)] public string? ContextType { get; set; }
    [SugarColumn(ColumnName = "context_id", IsNullable = true)] public string? ContextId { get; set; }
    [SugarColumn(ColumnName = "context_code", IsNullable = true)] public string? ContextCode { get; set; }
    [SugarColumn(ColumnName = "context_name", IsNullable = true)] public string? ContextName { get; set; }
    [SugarColumn(ColumnName = "kind")] public string Kind { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "summary", IsNullable = true)] public string? Summary { get; set; }
    [SugarColumn(ColumnName = "action_label")] public string ActionLabel { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "actions", ColumnDataType = "jsonb", IsNullable = true)] public string? Actions { get; set; }
    [SugarColumn(ColumnName = "priority")] public string Priority { get; set; } = "normal";
    [SugarColumn(ColumnName = "priority_weight")] public int PriorityWeight { get; set; } = 2;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "open";
    [SugarColumn(ColumnName = "claimed_by", IsNullable = true)] public Guid? ClaimedBy { get; set; }
    [SugarColumn(ColumnName = "claimed_at", IsNullable = true)] public DateTime? ClaimedAt { get; set; }
    [SugarColumn(ColumnName = "source_revision", IsNullable = true)] public int? SourceRevision { get; set; }
    [SugarColumn(ColumnName = "metadata", ColumnDataType = "jsonb", IsNullable = true)] public string? Metadata { get; set; }
    [SugarColumn(ColumnName = "due_at", IsNullable = true)] public DateTime? DueAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
    [SugarColumn(ColumnName = "closed_at", IsNullable = true)] public DateTime? ClosedAt { get; set; }
}

[SugarTable("sys_work_item_assignment")]
public class WorkItemAssignment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "work_item_id")] public Guid WorkItemId { get; set; }
    [SugarColumn(ColumnName = "assignee_type")] public string AssigneeType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "assignee_id", IsNullable = true)] public Guid? AssigneeId { get; set; }
    [SugarColumn(ColumnName = "assignee_code", IsNullable = true)] public string? AssigneeCode { get; set; }
    [SugarColumn(ColumnName = "org_id", IsNullable = true)] public Guid? OrgId { get; set; }
    [SugarColumn(ColumnName = "handle_mode")] public string HandleMode { get; set; } = "dedicated";
    [SugarColumn(ColumnName = "claimed_by", IsNullable = true)] public Guid? ClaimedBy { get; set; }
    [SugarColumn(ColumnName = "claimed_at", IsNullable = true)] public DateTime? ClaimedAt { get; set; }
    [SugarColumn(ColumnName = "metadata", ColumnDataType = "jsonb", IsNullable = true)] public string? Metadata { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
