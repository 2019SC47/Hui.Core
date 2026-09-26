using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_grid_layout")]
public class SGridLayout
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "menu_code")] public string MenuCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "layout_key")] public string LayoutKey { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "columns", ColumnDataType = "jsonb")] public string Columns { get; set; } = "[]";
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}
