using SqlSugar;

namespace Hui.Core.Recommend.Entities;

[SugarTable("recommend_event")]
public class RecommendEvent
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "content_type")] public string ContentType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content_id")] public Guid ContentId { get; set; }
    [SugarColumn(ColumnName = "event_type")] public string EventType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "value", IsNullable = true)] public decimal? Value { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
