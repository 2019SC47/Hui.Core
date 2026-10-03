using SqlSugar;

namespace Hui.Core.ERP.Entities;

[SugarTable("erp_budget")]
public class ErpBudget
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "document_no")] public string DocumentNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "document_date")] public DateTime DocumentDate { get; set; }
    [SugarColumn(ColumnName = "project_id", IsNullable = true)] public Guid? ProjectId { get; set; }
    [SugarColumn(ColumnName = "year")] public int Year { get; set; }
    [SugarColumn(ColumnName = "version_no")] public int VersionNo { get; set; }
    [SugarColumn(ColumnName = "currency_code")] public string CurrencyCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
    [SugarColumn(ColumnName = "closed_at", IsNullable = true)] public DateTime? ClosedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_budget_line")]
public class ErpBudgetLine
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "budget_id")] public Guid BudgetId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "subject_code")] public string SubjectCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "period")] public string Period { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "approved_amount")] public decimal ApprovedAmount { get; set; }
    [SugarColumn(ColumnName = "reserved_amount")] public decimal ReservedAmount { get; set; }
    [SugarColumn(ColumnName = "executed_amount")] public decimal ExecutedAmount { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
}

[SugarTable("erp_budget_commitment")]
public class ErpBudgetCommitment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "budget_line_id")] public Guid BudgetLineId { get; set; }
    [SugarColumn(ColumnName = "biz_type")] public string BizType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "biz_item_id")] public Guid BizItemId { get; set; }
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
    [SugarColumn(ColumnName = "executed_amount")] public decimal ExecutedAmount { get; set; }
    [SugarColumn(ColumnName = "released_amount")] public decimal ReleasedAmount { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "HELD";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_budget_flow")]
public class ErpBudgetFlow
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "budget_line_id")] public Guid BudgetLineId { get; set; }
    [SugarColumn(ColumnName = "commitment_id", IsNullable = true)] public Guid? CommitmentId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "event_type")] public string EventType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
    [SugarColumn(ColumnName = "operator_user_id")] public Guid OperatorUserId { get; set; }
    [SugarColumn(ColumnName = "occurred_at")] public DateTime OccurredAt { get; set; }
}
