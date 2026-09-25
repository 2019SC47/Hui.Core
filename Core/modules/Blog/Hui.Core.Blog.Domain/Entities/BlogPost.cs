using SqlSugar;

namespace Hui.Core.Blog.Entities;

[SugarTable("blog_post")]
public class BlogPost
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "author_id")] public Guid AuthorId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "summary", IsNullable = true)] public string? Summary { get; set; }
    [SugarColumn(ColumnName = "content")] public string Content { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "cover", IsNullable = true)] public string? Cover { get; set; }
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
    [SugarColumn(ColumnName = "view_count")] public int ViewCount { get; set; }
    [SugarColumn(ColumnName = "comment_count")] public int CommentCount { get; set; }
    [SugarColumn(ColumnName = "like_count")] public int LikeCount { get; set; }
    [SugarColumn(ColumnName = "favorite_count")] public int FavoriteCount { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
