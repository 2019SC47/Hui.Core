using SqlSugar;

namespace Hui.Core.Workflow.Entities;

[SugarTable("wf_application_version")]
public class WorkflowApplicationVersion
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "application_id")] public Guid ApplicationId { get; set; }
    [SugarColumn(ColumnName = "version_no")] public int VersionNo { get; set; }
    [SugarColumn(ColumnName = "schema_version")] public int SchemaVersion { get; set; } = 1;
    [SugarColumn(ColumnName = "contract_version", IsNullable = true)] public string? ContractVersion { get; set; }
    [SugarColumn(ColumnName = "business_contract_snapshot", ColumnDataType = "jsonb", IsNullable = true)] public string? BusinessContractSnapshot { get; set; }
    [SugarColumn(ColumnName = "designer_snapshot", ColumnDataType = "jsonb")] public string DesignerSnapshot { get; set; } = "{}";
    [SugarColumn(ColumnName = "data_schema", ColumnDataType = "jsonb")] public string DataSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "form_schema", ColumnDataType = "jsonb")] public string FormSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "ui_schema", ColumnDataType = "jsonb")] public string UiSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "rule_schema", ColumnDataType = "jsonb")] public string RuleSchema { get; set; } = "{}";
    [SugarColumn(ColumnName = "flow_definition", ColumnDataType = "jsonb")] public string FlowDefinition { get; set; } = "{}";
    [SugarColumn(ColumnName = "runtime_definition", ColumnDataType = "jsonb")] public string RuntimeDefinition { get; set; } = "{}";
    [SugarColumn(ColumnName = "settings", ColumnDataType = "jsonb")] public string Settings { get; set; } = "{}";
    [SugarColumn(ColumnName = "checksum")] public string Checksum { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "version_note", IsNullable = true)] public string? VersionNote { get; set; }
    [SugarColumn(ColumnName = "published_by")] public Guid PublishedBy { get; set; }
    [SugarColumn(ColumnName = "published_at")] public DateTime PublishedAt { get; set; }
}

