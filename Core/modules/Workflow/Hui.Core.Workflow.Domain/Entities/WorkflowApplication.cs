using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("wf_application")]
public class WorkflowApplication
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "application_code")] public string ApplicationCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "application_name")] public string ApplicationName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "business_system_code")] public string BusinessSystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "category")] public string Category { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "application_type")] public string ApplicationType { get; set; } = WorkflowApplicationTypes.Dynamic;
    [SugarColumn(ColumnName = "biz_type", IsNullable = true)] public string? BizType { get; set; }
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "current_version_id", IsNullable = true)] public Guid? CurrentVersionId { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

