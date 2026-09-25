using SqlSugar;

namespace Hui.Core.Blog.Entities;

[SugarTable("blog_post_tag")]
public class BlogPostTag
{
    [SugarColumn(ColumnName = "post_id", IsPrimaryKey = true)] public Guid PostId { get; set; }
    [SugarColumn(ColumnName = "tag_id", IsPrimaryKey = true)] public Guid TagId { get; set; }
}
