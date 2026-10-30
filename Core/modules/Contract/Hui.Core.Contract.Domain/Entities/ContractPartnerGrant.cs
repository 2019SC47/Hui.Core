using SqlSugar;

namespace Hui.Core.Contract.Entities;

[SugarTable("contract_partner_grant")]
public class ContractPartnerGrant
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "contract_id")] public Guid ContractId { get; set; }
    [SugarColumn(ColumnName = "company_id")] public Guid CompanyId { get; set; }
    [SugarColumn(ColumnName = "company_name", Length = 200)] public string CompanyName { get; set; } = "";
    [SugarColumn(ColumnName = "status", Length = 20)] public string Status { get; set; } = ContractGrantStatuses.Active;
    [SugarColumn(ColumnName = "expires_at", IsNullable = true)] public DateTime? ExpiresAt { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "content_hash", Length = 64)] public string ContentHash { get; set; } = "";
    [SugarColumn(ColumnName = "granted_by")] public Guid GrantedBy { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
