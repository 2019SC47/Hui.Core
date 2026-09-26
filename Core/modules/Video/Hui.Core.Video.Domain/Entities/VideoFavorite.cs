using SqlSugar;

namespace Hui.Core.Video.Entities;

[SugarTable("video_favorite")]
public class VideoFavorite
{
    [SugarColumn(ColumnName = "video_id", IsPrimaryKey = true)] public Guid VideoId { get; set; }
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
