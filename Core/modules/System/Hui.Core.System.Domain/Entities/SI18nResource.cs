using SqlSugar;

namespace Hui.Core.System.Entities;

[SugarTable("sys_i18n_resource")]
public class SI18nResource
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "system_code")] public string SystemCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "resource_key")] public string ResourceKey { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "language")] public string Language { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "value")] public string Value { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_by", IsNullable = true)] public Guid? CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
