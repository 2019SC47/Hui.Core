using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_grid_layout_preferred")]
public class SGridLayoutPreferred
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "system_code", IsPrimaryKey = true)] public string SystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "business_system_code", IsPrimaryKey = true)] public string BusinessSystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "menu_code", IsPrimaryKey = true)] public string MenuCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "grid_key", IsPrimaryKey = true)] public string GridKey { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "scene_key", IsPrimaryKey = true)] public string SceneKey { get; set; } = "DEFAULT";
    [SugarColumn(ColumnName = "layout_id")] public Guid LayoutId { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}
