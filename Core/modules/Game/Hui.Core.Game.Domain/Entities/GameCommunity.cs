using SqlSugar;

namespace Hui.Core.Game.Entities;

[SugarTable("game_community")]
public class GameCommunity
{
    [SugarColumn(ColumnName = "game_id", IsPrimaryKey = true)] public Guid GameId { get; set; }
    [SugarColumn(ColumnName = "forum_board_id", IsNullable = true)] public Guid? ForumBoardId { get; set; }
    [SugarColumn(ColumnName = "chat_session_id", IsNullable = true)] public Guid? ChatSessionId { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}
