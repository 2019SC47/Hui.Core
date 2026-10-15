using Hui.Core.Literature;
using SqlSugar;

namespace Hui.Core.Literature.Entities;

[SugarTable("lit_comment")]
public class LiteratureComment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "work_id")]
    public Guid WorkId { get; set; }

    [SugarColumn(ColumnName = "chapter_id", IsNullable = true)]
    public Guid? ChapterId { get; set; }

    [SugarColumn(ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "parent_id", IsNullable = true)]
    public Guid? ParentId { get; set; }

    [SugarColumn(ColumnName = "root_id", IsNullable = true)]
    public Guid? RootId { get; set; }

    [SugarColumn(ColumnName = "content")]
    public string Content { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "like_count")]
    public int LikeCount { get; set; }

    [SugarColumn(ColumnName = "reply_count")]
    public int ReplyCount { get; set; }

    [SugarColumn(ColumnName = "is_top")]
    public bool IsTop { get; set; }

    [SugarColumn(ColumnName = "status")]
    public short Status { get; set; } = LiteratureCommentStatuses.Visible;

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
