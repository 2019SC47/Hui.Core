using SqlSugar;

namespace Hui.Core.SRM.Entities;

[SugarTable("srm_qualification")]
public class SrmQualification
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "supplier_id")] public Guid SupplierId { get; set; }
    [SugarColumn(ColumnName = "supplier_code", Length = 50)] public string SupplierCode { get; set; } = "";
    [SugarColumn(ColumnName = "supplier_name", Length = 200)] public string SupplierName { get; set; } = "";
    [SugarColumn(ColumnName = "category", Length = 50)] public string Category { get; set; } = "";
    [SugarColumn(ColumnName = "name", Length = 200)] public string Name { get; set; } = "";
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = SrmQualificationStatuses.Active;
    [SugarColumn(ColumnName = "effective_from")] public DateTime EffectiveFrom { get; set; }
    [SugarColumn(ColumnName = "valid_until", IsNullable = true)] public DateTime? ValidUntil { get; set; }
    [SugarColumn(ColumnName = "remark", Length = 500, IsNullable = true)] public string? Remark { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "content_hash", Length = 64)] public string ContentHash { get; set; } = "";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
