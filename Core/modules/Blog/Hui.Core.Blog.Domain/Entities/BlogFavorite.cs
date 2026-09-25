using SqlSugar;

namespace Hui.Core.Blog.Entities;

[SugarTable("blog_favorite")]
public class BlogFavorite
{
    [SugarColumn(ColumnName = "post_id", IsPrimaryKey = true)] public Guid PostId { get; set; }
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
