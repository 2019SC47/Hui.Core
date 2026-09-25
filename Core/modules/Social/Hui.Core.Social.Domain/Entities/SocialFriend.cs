using SqlSugar;

namespace Hui.Core.Social.Entities;

[SugarTable("social_friend")]
public class SocialFriend
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "friend_id", IsPrimaryKey = true)]
    public Guid FriendId { get; set; }

    [SugarColumn(ColumnName = "remark", IsNullable = true)]
    public string? Remark { get; set; }

    [SugarColumn(ColumnName = "group_id", IsNullable = true)]
    public Guid? GroupId { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
