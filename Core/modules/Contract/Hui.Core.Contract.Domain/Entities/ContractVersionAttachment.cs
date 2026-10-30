using SqlSugar;

namespace Hui.Core.Contract.Entities;

[SugarTable("contract_version_attachment")]
public class ContractVersionAttachment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "contract_id")] public Guid ContractId { get; set; }
    [SugarColumn(ColumnName = "version_id")] public Guid VersionId { get; set; }
    [SugarColumn(ColumnName = "file_id")] public Guid FileId { get; set; }
    [SugarColumn(ColumnName = "file_name", Length = 500)] public string FileName { get; set; } = "";
    [SugarColumn(ColumnName = "file_size")] public long FileSize { get; set; }
    [SugarColumn(ColumnName = "sort_order")] public int SortOrder { get; set; }
}
