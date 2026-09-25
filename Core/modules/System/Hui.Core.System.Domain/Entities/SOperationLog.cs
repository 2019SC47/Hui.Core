using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_operation_log")]
public class SOperationLog
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id", IsNullable = true)] public Guid? UserId { get; set; }
    [SugarColumn(ColumnName = "employee_id", IsNullable = true)] public Guid? EmployeeId { get; set; }
    [SugarColumn(ColumnName = "org_id", IsNullable = true)] public Guid? OrgId { get; set; }
    [SugarColumn(ColumnName = "method")] public string Method { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "path")] public string Path { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status_code")] public int StatusCode { get; set; }
    [SugarColumn(ColumnName = "success")] public bool Success { get; set; }
    [SugarColumn(ColumnName = "duration_ms")] public long DurationMs { get; set; }
    [SugarColumn(ColumnName = "ip", IsNullable = true)] public string? Ip { get; set; }
    [SugarColumn(ColumnName = "user_agent", IsNullable = true)] public string? UserAgent { get; set; }
    [SugarColumn(ColumnName = "trace_id", IsNullable = true)] public string? TraceId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
