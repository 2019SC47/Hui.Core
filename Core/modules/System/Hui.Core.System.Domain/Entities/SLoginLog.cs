using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_login_log")]
public class SLoginLog
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id", IsNullable = true)] public Guid? UserId { get; set; }
    [SugarColumn(ColumnName = "account")] public string Account { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "platform")] public string Platform { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "success")] public bool Success { get; set; }
    [SugarColumn(ColumnName = "failure_reason", IsNullable = true)] public string? FailureReason { get; set; }
    [SugarColumn(ColumnName = "ip", IsNullable = true)] public string? Ip { get; set; }
    [SugarColumn(ColumnName = "user_agent", IsNullable = true)] public string? UserAgent { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
