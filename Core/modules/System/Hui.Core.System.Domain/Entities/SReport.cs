using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_report")]
public class SReport
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "reporter_user_id")] public Guid ReporterUserId { get; set; }
    [SugarColumn(ColumnName = "target_type")] public string TargetType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "target_id")] public Guid TargetId { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "result", IsNullable = true)] public string? Result { get; set; }
    [SugarColumn(ColumnName = "handled_by", IsNullable = true)] public Guid? HandledBy { get; set; }
    [SugarColumn(ColumnName = "handled_at", IsNullable = true)] public DateTime? HandledAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
