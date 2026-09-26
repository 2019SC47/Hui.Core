using SqlSugar;

namespace Hui.Core.Podcast.Entities;

[SugarTable("podcast_subscribe")]
public class PodcastSubscribe
{
    [SugarColumn(ColumnName = "podcast_id", IsPrimaryKey = true)] public Guid PodcastId { get; set; }
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
