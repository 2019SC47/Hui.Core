using SqlSugar;

namespace Hui.Core.Social.Entities;

[SugarTable("social_friend_request")]
public class SocialFriendRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "from_user_id")]
    public Guid FromUserId { get; set; }

    [SugarColumn(ColumnName = "to_user_id")]
    public Guid ToUserId { get; set; }

    [SugarColumn(ColumnName = "message", IsNullable = true)]
    public string? Message { get; set; }

    [SugarColumn(ColumnName = "status")]
    public short Status { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "handled_at", IsNullable = true)]
    public DateTime? HandledAt { get; set; }
}
