using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("wf_v1_instance")]
public class WorkflowV1Instance
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "instance_no")] public string InstanceNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "model_id")] public Guid ModelId { get; set; }
    [SugarColumn(ColumnName = "model_version")] public string ModelVersion { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "graph_snapshot", ColumnDataType = "text")] public string GraphSnapshot { get; set; } = "{}";
    [SugarColumn(ColumnName = "variables", ColumnDataType = "text", IsNullable = true)] public string? Variables { get; set; }
    [SugarColumn(ColumnName = "biz_type")] public string BizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "biz_id")] public string BizId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "category")] public string Category { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "priority")] public string Priority { get; set; } = WorkflowPriorities.Normal;
    [SugarColumn(ColumnName = "starter_id")] public Guid StarterId { get; set; }
    [SugarColumn(ColumnName = "current_node_id", IsNullable = true)] public string? CurrentNodeId { get; set; }
    [SugarColumn(ColumnName = "current_node_name", IsNullable = true)] public string? CurrentNodeName { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = WorkflowInstanceStatuses.Running;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "completed_at", IsNullable = true)] public DateTime? CompletedAt { get; set; }
}
