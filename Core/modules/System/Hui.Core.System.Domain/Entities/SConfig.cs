using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_config")]
public class SConfig
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "config_key")] public string ConfigKey { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "config_value", IsNullable = true)] public string? ConfigValue { get; set; }
    [SugarColumn(ColumnName = "group_code", IsNullable = true)] public string? GroupCode { get; set; }
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "is_public")] public bool IsPublic { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_by", IsNullable = true)] public Guid? CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
