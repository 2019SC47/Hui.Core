using SqlSugar;

namespace Hui.Core.Storage.Entities;

[SugarTable("file_relation")]
public class FileRelation
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "file_id")] public Guid FileId { get; set; }
    [SugarColumn(ColumnName = "biz_type")] public string BizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "biz_id")] public Guid BizId { get; set; }
    [SugarColumn(ColumnName = "biz_sub_id", IsNullable = true)] public Guid? BizSubId { get; set; }
    [SugarColumn(ColumnName = "display_name", IsNullable = true)] public string? DisplayName { get; set; }
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "created_by", IsNullable = true)] public Guid? CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
