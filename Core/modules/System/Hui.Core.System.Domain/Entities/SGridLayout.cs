using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_grid_layout")]
public class SGridLayout
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "system_code")] public string SystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "business_system_code")] public string BusinessSystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "menu_code")] public string MenuCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "grid_key")] public string GridKey { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "scene_key")] public string SceneKey { get; set; } = "DEFAULT";
    [SugarColumn(ColumnName = "layout_name")] public string LayoutName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "scope_type")] public string ScopeType { get; set; } = "U";
    [SugarColumn(ColumnName = "layout_json", ColumnDataType = "jsonb")] public string LayoutJson { get; set; } = "{}";
    [SugarColumn(ColumnName = "is_public_default")] public bool IsPublicDefault { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}
