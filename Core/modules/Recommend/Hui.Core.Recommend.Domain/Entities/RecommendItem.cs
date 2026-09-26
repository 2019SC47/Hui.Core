using SqlSugar;

namespace Hui.Core.Recommend.Entities;

[SugarTable("recommend_item")]
public class RecommendItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "content_type")] public string ContentType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content_id")] public Guid ContentId { get; set; }
    [SugarColumn(ColumnName = "author_id", IsNullable = true)] public Guid? AuthorId { get; set; }
    [SugarColumn(ColumnName = "board_id", IsNullable = true)] public Guid? BoardId { get; set; }
    [SugarColumn(ColumnName = "game_id", IsNullable = true)] public Guid? GameId { get; set; }
    [SugarColumn(ColumnName = "title", IsNullable = true)] public string? Title { get; set; }
    [SugarColumn(ColumnName = "summary", IsNullable = true)] public string? Summary { get; set; }
    [SugarColumn(ColumnName = "cover", IsNullable = true)] public string? Cover { get; set; }
    [SugarColumn(ColumnName = "published_at")] public DateTime PublishedAt { get; set; }
    [SugarColumn(ColumnName = "quality_score")] public decimal QualityScore { get; set; }
    [SugarColumn(ColumnName = "hot_score")] public decimal HotScore { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
