using SqlSugar;

namespace Hui.Core.Search.Entities;

[SugarTable("search_document")]
public class SearchDocument
{
    [SugarColumn(ColumnName = "content_type", IsPrimaryKey = true)]
    public string ContentType { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "content_id", IsPrimaryKey = true)]
    public Guid ContentId { get; set; }

    [SugarColumn(ColumnName = "title")]
    public string Title { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "summary", IsNullable = true)]
    public string? Summary { get; set; }

    [SugarColumn(ColumnName = "keywords", IsNullable = true)]
    public string? Keywords { get; set; }

    [SugarColumn(ColumnName = "search_text")]
    public string SearchText { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "cover", IsNullable = true)]
    public string? Cover { get; set; }

    [SugarColumn(ColumnName = "author_id", IsNullable = true)]
    public Guid? AuthorId { get; set; }

    [SugarColumn(ColumnName = "author_text", IsNullable = true)]
    public string? AuthorText { get; set; }

    [SugarColumn(ColumnName = "published_at")]
    public DateTime PublishedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at")]
    public DateTime UpdatedAt { get; set; }
}
