using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_notification_broadcast")]
public class SNotificationBroadcast
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "actor_user_id", IsNullable = true)] public Guid? ActorUserId { get; set; }
    [SugarColumn(ColumnName = "type")] public string Type { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content", IsNullable = true)] public string? Content { get; set; }
    [SugarColumn(ColumnName = "biz_type", IsNullable = true)] public string? BizType { get; set; }
    [SugarColumn(ColumnName = "biz_id", IsNullable = true)] public Guid? BizId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("sys_notification_broadcast_target")]
public class SNotificationBroadcastTarget
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "broadcast_id")] public Guid BroadcastId { get; set; }
    [SugarColumn(ColumnName = "target_type")] public string TargetType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "target_id", IsNullable = true)] public Guid? TargetId { get; set; }
}

[SugarTable("sys_notification_broadcast_state")]
public class SNotificationBroadcastState
{
    [SugarColumn(ColumnName = "broadcast_id", IsPrimaryKey = true)] public Guid BroadcastId { get; set; }
    [SugarColumn(ColumnName = "user_id", IsPrimaryKey = true)] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "read_at", IsNullable = true)] public DateTime? ReadAt { get; set; }
    [SugarColumn(ColumnName = "deleted_at", IsNullable = true)] public DateTime? DeletedAt { get; set; }
}
