using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_blacklist")]
public class SBlacklist
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "type")] public string Type { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "user_id", IsNullable = true)] public Guid? UserId { get; set; }
    [SugarColumn(ColumnName = "value", IsNullable = true)] public string? Value { get; set; }
    [SugarColumn(ColumnName = "reason", IsNullable = true)] public string? Reason { get; set; }
    [SugarColumn(ColumnName = "expires_at", IsNullable = true)] public DateTime? ExpiresAt { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_by", IsNullable = true)] public Guid? CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
