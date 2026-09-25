using SqlSugar;

namespace Hui.Core.Social.Entities;

[SugarTable("social_block")]
public class SocialBlock
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "blocked_user_id", IsPrimaryKey = true)] public Guid BlockedUserId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
