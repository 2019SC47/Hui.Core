using SqlSugar;

namespace Hui.Core.Game.Entities;

[SugarTable("game_follow")]
public class GameFollow
{
    [SugarColumn(ColumnName = "game_id", IsPrimaryKey = true)] public Guid GameId { get; set; }
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
