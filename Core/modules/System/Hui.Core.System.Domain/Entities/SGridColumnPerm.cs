using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_grid_column_perm")]
public class SGridColumnPerm
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "system_code")] public string SystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "business_system_code")] public string BusinessSystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "menu_code")] public string MenuCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "grid_key")] public string GridKey { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "scene_key")] public string SceneKey { get; set; } = "DEFAULT";
    [SugarColumn(ColumnName = "role_key")] public string RoleKey { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "column_id")] public string ColumnId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "can_view")] public bool CanView { get; set; } = true;
    [SugarColumn(ColumnName = "can_edit")] public bool CanEdit { get; set; } = true;
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}
