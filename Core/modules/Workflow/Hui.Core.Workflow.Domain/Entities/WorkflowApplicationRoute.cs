using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("wf_application_route")]
public class WorkflowApplicationRoute
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "biz_type")] public string BizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "organization_id", IsNullable = true)] public Guid? OrganizationId { get; set; }
    [SugarColumn(ColumnName = "rule_schema", ColumnDataType = "jsonb")] public string RuleSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "application_id")] public Guid ApplicationId { get; set; }
    [SugarColumn(ColumnName = "priority")] public int Priority { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

