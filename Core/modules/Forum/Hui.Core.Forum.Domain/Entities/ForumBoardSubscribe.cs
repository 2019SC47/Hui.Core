using SqlSugar;

namespace Hui.Core.Forum.Entities;

[SugarTable("forum_board_subscribe")]
public class ForumBoardSubscribe
{
    [SugarColumn(ColumnName = "board_id", IsPrimaryKey = true)] public Guid BoardId { get; set; }
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
