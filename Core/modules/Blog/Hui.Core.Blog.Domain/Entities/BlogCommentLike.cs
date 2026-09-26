using SqlSugar;

namespace Hui.Core.Blog.Entities;

[SugarTable("blog_comment_like")]
public class BlogCommentLike
{
    [SugarColumn(ColumnName = "comment_id", IsPrimaryKey = true)] public Guid CommentId { get; set; }
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
