using SqlSugar;
using Volo.Abp.Domain.Entities;

namespace Hui.Core.CRM.Entities;

[SugarTable("crm_lead")]
public class CrmLead : Entity<Guid>
{
    public CrmLead() { }
    public CrmLead(Guid id) : base(id) { }

    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public override Guid Id { get; protected set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "title", Length = 200)] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "company_name", Length = 200)] public string CompanyName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "contact_name", Length = 100, IsNullable = true)] public string? ContactName { get; set; }
    [SugarColumn(ColumnName = "contact_phone", Length = 50, IsNullable = true)] public string? ContactPhone { get; set; }
    [SugarColumn(ColumnName = "owner_user_id")] public Guid OwnerUserId { get; set; }
    [SugarColumn(ColumnName = "description", Length = 2000, IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; } = 1;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
