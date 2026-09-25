using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("wf_model")]
public class WorkflowModel
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "model_code")] public string ModelCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "model_name")] public string ModelName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "category")] public string Category { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "ref_form_code", IsNullable = true)] public string? RefFormCode { get; set; }
    [SugarColumn(ColumnName = "version")] public string Version { get; set; } = "v1.0.0";
    [SugarColumn(ColumnName = "is_published")] public bool IsPublished { get; set; }
    [SugarColumn(ColumnName = "is_active")] public bool IsActive { get; set; } = true;
    [SugarColumn(ColumnName = "graph_data", ColumnDataType = "text")] public string GraphData { get; set; } = "{}";
    [SugarColumn(ColumnName = "published_graph_data", ColumnDataType = "text", IsNullable = true)] public string? PublishedGraphData { get; set; }
    [SugarColumn(ColumnName = "global_config", ColumnDataType = "text", IsNullable = true)] public string? GlobalConfig { get; set; }
    [SugarColumn(ColumnName = "published_global_config", ColumnDataType = "text", IsNullable = true)] public string? PublishedGlobalConfig { get; set; }
    [SugarColumn(ColumnName = "created_by", IsNullable = true)] public Guid? CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
}
