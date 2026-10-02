using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("wf_v1_task")]
public class WorkflowV1Task
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "instance_id")] public Guid InstanceId { get; set; }
    [SugarColumn(ColumnName = "node_id")] public string NodeId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "task_name")] public string TaskName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "assignee_type")] public string AssigneeType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "assignee_id")] public string AssigneeId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "operator_id", IsNullable = true)] public Guid? OperatorId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = WorkflowTaskStatuses.Pending;
    [SugarColumn(ColumnName = "action", IsNullable = true)] public string? Action { get; set; }
    [SugarColumn(ColumnName = "comment", IsNullable = true)] public string? Comment { get; set; }
    [SugarColumn(ColumnName = "field_permissions", ColumnDataType = "text", IsNullable = true)] public string? FieldPermissions { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "handled_at", IsNullable = true)] public DateTime? HandledAt { get; set; }
}
