using SqlSugar;

namespace Hui.Core.Literature.Entities;

[SugarTable("lit_chapter")]
public class LiteratureChapter
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "work_id")]
    public Guid WorkId { get; set; }

    [SugarColumn(ColumnName = "volume_id")]
    public Guid VolumeId { get; set; }

    [SugarColumn(ColumnName = "title")]
    public string Title { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "sort_order")]
    public int SortOrder { get; set; }

    [SugarColumn(ColumnName = "word_count")]
    public int WordCount { get; set; }

    [SugarColumn(ColumnName = "status")]
    public short Status { get; set; }

    [SugarColumn(ColumnName = "draft_content")]
    public string DraftContent { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "published_content")]
    public string PublishedContent { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "published_at", IsNullable = true)]
    public DateTime? PublishedAt { get; set; }

    [SugarColumn(ColumnName = "revision")]
    public int Revision { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; }

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}
