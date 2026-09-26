using SqlSugar;

namespace Hui.Core.Video.Entities;

[SugarTable("video_comment")]
public class VideoComment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "video_id")] public Guid VideoId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "parent_id", IsNullable = true)] public Guid? ParentId { get; set; }
    [SugarColumn(ColumnName = "reply_user_id", IsNullable = true)] public Guid? ReplyUserId { get; set; }
    [SugarColumn(ColumnName = "content")] public string Content { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "like_count")] public int LikeCount { get; set; }
    [SugarColumn(ColumnName = "is_top")] public bool IsTop { get; set; }
    [SugarColumn(ColumnName = "hidden")] public bool Hidden { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
