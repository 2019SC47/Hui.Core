using SqlSugar;

namespace Hui.Core.Video.Entities;

[SugarTable("video_info")]
public class VideoInfo
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "author_id")] public Guid AuthorId { get; set; }
    [SugarColumn(ColumnName = "category_id", IsNullable = true)] public Guid? CategoryId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "cover", IsNullable = true)] public string? Cover { get; set; }
    [SugarColumn(ColumnName = "video_url")] public string VideoUrl { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "duration_seconds")] public int DurationSeconds { get; set; }
    [SugarColumn(ColumnName = "tags", ColumnDataType = "jsonb")] public string Tags { get; set; } = "[]";
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "danmaku_enabled")] public bool DanmakuEnabled { get; set; } = true;
    [SugarColumn(ColumnName = "play_count")] public int PlayCount { get; set; }
    [SugarColumn(ColumnName = "like_count")] public int LikeCount { get; set; }
    [SugarColumn(ColumnName = "favorite_count")] public int FavoriteCount { get; set; }
    [SugarColumn(ColumnName = "danmaku_count")] public int DanmakuCount { get; set; }
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
