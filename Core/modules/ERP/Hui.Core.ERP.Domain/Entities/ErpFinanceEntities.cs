using SqlSugar;

namespace Hui.Core.ERP.Entities;

[SugarTable("erp_payable")]
public class ErpPayable
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "supplier_id")] public Guid SupplierId { get; set; }
    [SugarColumn(ColumnName = "source_type")] public string SourceType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "source_id")] public Guid SourceId { get; set; }
    [SugarColumn(ColumnName = "currency_code")] public string CurrencyCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "original_amount")] public decimal OriginalAmount { get; set; }
    [SugarColumn(ColumnName = "adjusted_amount")] public decimal AdjustedAmount { get; set; }
    [SugarColumn(ColumnName = "paid_amount")] public decimal PaidAmount { get; set; }
    [SugarColumn(ColumnName = "reserved_payment_amount")] public decimal ReservedPaymentAmount { get; set; }
    [SugarColumn(ColumnName = "due_date", IsNullable = true)] public DateTime? DueDate { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "OPEN";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_payment_request")]
public class ErpPaymentRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "document_no")] public string DocumentNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "document_date")] public DateTime DocumentDate { get; set; }
    [SugarColumn(ColumnName = "supplier_id")] public Guid SupplierId { get; set; }
    [SugarColumn(ColumnName = "currency_code")] public string CurrencyCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "total_amount")] public decimal TotalAmount { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "execution_status")] public string ExecutionStatus { get; set; } = "UNPAID";
    [SugarColumn(ColumnName = "workflow_instance_id", IsNullable = true)] public Guid? WorkflowInstanceId { get; set; }
    [SugarColumn(ColumnName = "submitted_at", IsNullable = true)] public DateTime? SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "closed_at", IsNullable = true)] public DateTime? ClosedAt { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_payment_request_item")]
public class ErpPaymentRequestItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "request_id")] public Guid RequestId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "payable_id")] public Guid PayableId { get; set; }
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
}

[SugarTable("erp_payment")]
public class ErpPayment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "payment_no")] public string PaymentNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "request_id", IsNullable = true)] public Guid? RequestId { get; set; }
    [SugarColumn(ColumnName = "supplier_id")] public Guid SupplierId { get; set; }
    [SugarColumn(ColumnName = "currency_code")] public string CurrencyCode { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
    [SugarColumn(ColumnName = "paid_at")] public DateTime PaidAt { get; set; }
    [SugarColumn(ColumnName = "channel")] public string Channel { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "reference_no")] public string ReferenceNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "POSTED";
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_payment_allocation")]
public class ErpPaymentAllocation
{
    [SugarColumn(ColumnName = "payment_id", IsPrimaryKey = true)] public Guid PaymentId { get; set; }
    [SugarColumn(ColumnName = "payable_id", IsPrimaryKey = true)] public Guid PayableId { get; set; }
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
}
