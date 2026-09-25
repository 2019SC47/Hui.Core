using SqlSugar;

namespace Hui.Core.Game.Entities;

[SugarTable("game_platform")]
public class GamePlatform
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "game_id")] public Guid GameId { get; set; }
    [SugarColumn(ColumnName = "platform")] public string Platform { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "external_id")] public string ExternalId { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "url", IsNullable = true)] public string? Url { get; set; }
    [SugarColumn(ColumnName = "external_updated_at", IsNullable = true)] public DateTime? ExternalUpdatedAt { get; set; }
    [SugarColumn(ColumnName = "price_change_number", IsNullable = true)] public long? PriceChangeNumber { get; set; }
    [SugarColumn(ColumnName = "synced_at", IsNullable = true)] public DateTime? SyncedAt { get; set; }
}
