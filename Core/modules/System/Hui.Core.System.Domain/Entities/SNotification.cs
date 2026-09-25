using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_notification")]
public class SNotification
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "actor_user_id", IsNullable = true)] public Guid? ActorUserId { get; set; }
    [SugarColumn(ColumnName = "type")] public string Type { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content", IsNullable = true)] public string? Content { get; set; }
    [SugarColumn(ColumnName = "biz_type", IsNullable = true)] public string? BizType { get; set; }
    [SugarColumn(ColumnName = "biz_id", IsNullable = true)] public Guid? BizId { get; set; }
    [SugarColumn(ColumnName = "is_read")] public bool IsRead { get; set; }
    [SugarColumn(ColumnName = "read_at", IsNullable = true)] public DateTime? ReadAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
