using SqlSugar;

namespace Hui.Core.Game.Entities;

[SugarTable("game_info")]
public class GameInfo
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name_en", IsNullable = true)] public string? NameEn { get; set; }
    [SugarColumn(ColumnName = "cover", IsNullable = true)] public string? Cover { get; set; }
    [SugarColumn(ColumnName = "banner", IsNullable = true)] public string? Banner { get; set; }
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "developer", IsNullable = true)] public string? Developer { get; set; }
    [SugarColumn(ColumnName = "publisher", IsNullable = true)] public string? Publisher { get; set; }
    [SugarColumn(ColumnName = "release_date", IsNullable = true)] public DateOnly? ReleaseDate { get; set; }
    [SugarColumn(ColumnName = "official_url", IsNullable = true)] public string? OfficialUrl { get; set; }
    [SugarColumn(ColumnName = "score")] public decimal Score { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
