using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("wf_application_draft")]
public class WorkflowApplicationDraft
{
    [SugarColumn(ColumnName = "application_id", IsPrimaryKey = true)] public Guid ApplicationId { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "designer_data", ColumnDataType = "jsonb")] public string DesignerData { get; set; } = "{}";
    [SugarColumn(ColumnName = "data_schema", ColumnDataType = "jsonb")] public string DataSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "form_schema", ColumnDataType = "jsonb")] public string FormSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "ui_schema", ColumnDataType = "jsonb")] public string UiSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "rule_schema", ColumnDataType = "jsonb")] public string RuleSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "flow_schema", ColumnDataType = "jsonb")] public string FlowSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "settings", ColumnDataType = "jsonb")] public string Settings { get; set; } = "{}";
    [SugarColumn(ColumnName = "updated_by")] public Guid UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}

