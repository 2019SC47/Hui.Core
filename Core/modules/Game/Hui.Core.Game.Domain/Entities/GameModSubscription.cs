using SqlSugar;

namespace Hui.Core.Game.Entities;

[SugarTable("game_mod_subscription")]
public class GameModSubscription
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "mod_id")]
    public Guid ModId { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
