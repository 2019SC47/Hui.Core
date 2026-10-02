using SqlSugar;

namespace Hui.Core.ERP.Entities;

[SugarTable("erp_contract")]
public class ErpContract
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "document_no")] public string DocumentNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "contract_type")] public string ContractType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "counterparty_type")] public string CounterpartyType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "counterparty_id")] public Guid CounterpartyId { get; set; }
    [SugarColumn(ColumnName = "project_id", IsNullable = true)] public Guid? ProjectId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "current_version_id", IsNullable = true)] public Guid? CurrentVersionId { get; set; }
    [SugarColumn(ColumnName = "signed_version_id", IsNullable = true)] public Guid? SignedVersionId { get; set; }
    [SugarColumn(ColumnName = "start_date", IsNullable = true)] public DateTime? StartDate { get; set; }
    [SugarColumn(ColumnName = "end_date", IsNullable = true)] public DateTime? EndDate { get; set; }
    [SugarColumn(ColumnName = "total_amount")] public decimal TotalAmount { get; set; }
    [SugarColumn(ColumnName = "currency_code")] public string CurrencyCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "sign_command_id", IsNullable = true)] public Guid? SignCommandId { get; set; }
    [SugarColumn(ColumnName = "signed_by", IsNullable = true)] public Guid? SignedBy { get; set; }
    [SugarColumn(ColumnName = "signed_at", IsNullable = true)] public DateTime? SignedAt { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_contract_version")]
public class ErpContractVersion
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "contract_id")] public Guid ContractId { get; set; }
    [SugarColumn(ColumnName = "version_no")] public int VersionNo { get; set; }
    [SugarColumn(ColumnName = "terms")] public string Terms { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
    [SugarColumn(ColumnName = "checksum")] public string Checksum { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
