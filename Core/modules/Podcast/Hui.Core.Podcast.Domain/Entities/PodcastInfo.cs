using SqlSugar;

namespace Hui.Core.Podcast.Entities;

[SugarTable("podcast_info")]
public class PodcastInfo
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "author_id")] public Guid AuthorId { get; set; }
    [SugarColumn(ColumnName = "category_id", IsNullable = true)] public Guid? CategoryId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "cover", IsNullable = true)] public string? Cover { get; set; }
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "episode_count")] public int EpisodeCount { get; set; }
    [SugarColumn(ColumnName = "subscribe_count")] public int SubscribeCount { get; set; }
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
