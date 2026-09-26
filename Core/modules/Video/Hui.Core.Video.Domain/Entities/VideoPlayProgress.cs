using SqlSugar;

namespace Hui.Core.Video.Entities;

[SugarTable("video_play_progress")]
public class VideoPlayProgress
{
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "video_id", IsPrimaryKey = true)] public Guid VideoId { get; set; }
    [SugarColumn(ColumnName = "seconds")] public int Seconds { get; set; }
    [SugarColumn(ColumnName = "duration_seconds")] public int DurationSeconds { get; set; }
    [SugarColumn(ColumnName = "updated_at")] public DateTime UpdatedAt { get; set; }
}
