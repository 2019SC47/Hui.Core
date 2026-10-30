using SqlSugar;

namespace Hui.Core.SRM.Entities;

[SugarTable("srm_qualification_attachment")]
public class SrmQualificationAttachment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "qualification_id")] public Guid QualificationId { get; set; }
    [SugarColumn(ColumnName = "file_id")] public Guid FileId { get; set; }
    [SugarColumn(ColumnName = "file_name", Length = 500)] public string FileName { get; set; } = "";
    [SugarColumn(ColumnName = "file_size")] public long FileSize { get; set; }
    [SugarColumn(ColumnName = "sort_order")] public int SortOrder { get; set; }
}
