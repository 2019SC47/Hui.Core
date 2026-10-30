using SqlSugar;

namespace Hui.Core.SRM.Entities;

[SugarTable("srm_review_draft")]
public class SrmReviewDraft
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "supplier_id")] public Guid SupplierId { get; set; }
    [SugarColumn(ColumnName = "supplier_code", Length = 50)] public string SupplierCode { get; set; } = "";
    [SugarColumn(ColumnName = "supplier_name", Length = 200)] public string SupplierName { get; set; } = "";
    [SugarColumn(ColumnName = "reviewer_user_id")] public Guid ReviewerUserId { get; set; }
    [SugarColumn(ColumnName = "summary", Length = 2000)] public string Summary { get; set; } = "";
    [SugarColumn(ColumnName = "conclusion", Length = 20, IsNullable = true)] public string? Conclusion { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
