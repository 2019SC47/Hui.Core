using SqlSugar;

namespace Hui.Core.Game.Entities;

[SugarTable("game_mod_audit")]
public class GameModAudit
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "mod_id")]
    public Guid ModId { get; set; }

    [SugarColumn(ColumnName = "operator_user_id")]
    public Guid OperatorUserId { get; set; }

    [SugarColumn(ColumnName = "action")]
    public string Action { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "reason")]
    public string Reason { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
