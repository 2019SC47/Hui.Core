using SqlSugar;

namespace Hui.Core.Literature.Entities;

[SugarTable("lit_comment_like")]
public class LiteratureCommentLike
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "comment_id")]
    public Guid CommentId { get; set; }

    [SugarColumn(ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }
}
