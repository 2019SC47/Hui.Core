using SqlSugar;

namespace Hui.Core.Video.Entities;

[SugarTable("video_danmaku")]
public class VideoDanmaku
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "video_id")] public Guid VideoId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "time_sec")] public decimal TimeSec { get; set; }
    [SugarColumn(ColumnName = "content")] public string Content { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "color")] public string Color { get; set; } = "#ffffff";
    [SugarColumn(ColumnName = "mode")] public short Mode { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
