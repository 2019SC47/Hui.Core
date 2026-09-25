using SqlSugar;

namespace Hui.Core.Social.Entities;

[SugarTable("social_follow")]
public class SocialFollow
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "follower_user_id")] public Guid FollowerUserId { get; set; }
    [SugarColumn(ColumnName = "following_user_id")] public Guid FollowingUserId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
