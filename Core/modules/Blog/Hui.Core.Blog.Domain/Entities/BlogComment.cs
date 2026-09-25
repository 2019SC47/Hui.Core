using SqlSugar;

namespace Hui.Core.Blog.Entities;

[SugarTable("blog_comment")]
public class BlogComment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "post_id")] public Guid PostId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "parent_id", IsNullable = true)] public Guid? ParentId { get; set; }
    [SugarColumn(ColumnName = "reply_user_id", IsNullable = true)] public Guid? ReplyUserId { get; set; }
    [SugarColumn(ColumnName = "content")] public string Content { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
