using SqlSugar;

namespace Hui.Core.Literature.Entities;

[SugarTable("lit_work")]
public class LiteratureWork
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "author_id")]
    public Guid AuthorId { get; set; }

    [SugarColumn(ColumnName = "title")]
    public string Title { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "summary", IsNullable = true)]
    public string? Summary { get; set; }

    [SugarColumn(ColumnName = "cover_file_id", IsNullable = true)]
    public Guid? CoverFileId { get; set; }

    [SugarColumn(ColumnName = "category_name")]
    public string CategoryName { get; set; } = "default";

    [SugarColumn(ColumnName = "status")]
    public short Status { get; set; }

    [SugarColumn(ColumnName = "total_words")]
    public int TotalWords { get; set; }

    [SugarColumn(ColumnName = "chapter_count")]
    public int ChapterCount { get; set; }

    [SugarColumn(ColumnName = "view_count")]
    public int ViewCount { get; set; }

    [SugarColumn(ColumnName = "revision")]
    public int Revision { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
