using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.ERP.Admin;

public sealed class ErpPayableQuery : PageRequest
{
    public Guid? SupplierId { get; set; }
    public string? Status { get; set; }
    public DateTime? DueFrom { get; set; }
    public DateTime? DueTo { get; set; }
}

public sealed class ErpPayableDto
{
    public Guid Id { get; set; }
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public string SourceType { get; set; } = string.Empty;
    public Guid SourceId { get; set; }
    public string CurrencyCode { get; set; } = string.Empty;
    public decimal OriginalAmount { get; set; }
    public decimal AdjustedAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal ReservedPaymentAmount { get; set; }
    public decimal OutstandingAmount { get; set; }
    public decimal AvailablePaymentAmount { get; set; }
    public DateTime? DueDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ErpPaymentRequestQuery : PageRequest
{
    public Guid? SupplierId { get; set; }
    public string? Status { get; set; }
    public string? ExecutionStatus { get; set; }
}

public sealed class SaveErpPaymentRequestInput
{
    public Guid? Id { get; set; }
    public Guid SupplierId { get; set; }
    [Required, StringLength(3)] public string CurrencyCode { get; set; } = "CNY";
    public DateTime DocumentDate { get; set; } = DateTime.UtcNow.Date;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [MinLength(1), MaxLength(500)] public List<SaveErpPaymentRequestItemInput> Items { get; set; } = [];
}

public sealed class SaveErpPaymentRequestItemInput
{
    public Guid PayableId { get; set; }
    [Range(typeof(decimal), "0.01", "999999999999999999.99")] public decimal Amount { get; set; }
}

public sealed class SubmitErpPaymentRequestInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class CancelErpPaymentRequestInput
{
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [StringLength(500)] public string? Comment { get; set; }
}

public sealed class ErpPaymentRequestItemDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid PayableId { get; set; }
    public string SourceType { get; set; } = string.Empty;
    public Guid SourceId { get; set; }
    public decimal Amount { get; set; }
    public DateTime? DueDate { get; set; }
}

public sealed class ErpPaymentRequestDto
{
    public Guid Id { get; set; }
    public string DocumentNo { get; set; } = string.Empty;
    public DateTime DocumentDate { get; set; }
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public string CurrencyCode { get; set; } = string.Empty;
    public decimal TotalAmount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string ExecutionStatus { get; set; } = string.Empty;
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<ErpPaymentRequestItemDto> Items { get; set; } = [];
}

public sealed class ErpPaymentQuery : PageRequest
{
    public Guid? SupplierId { get; set; }
    public Guid? RequestId { get; set; }
    public DateTime? PaidFrom { get; set; }
    public DateTime? PaidTo { get; set; }
}

public sealed class PostErpPaymentInput
{
    public Guid? RequestId { get; set; }
    public Guid SupplierId { get; set; }
    [Required, StringLength(3)] public string CurrencyCode { get; set; } = "CNY";
    [Range(typeof(decimal), "0.01", "999999999999999999.99")] public decimal Amount { get; set; }
    public DateTime PaidAt { get; set; } = DateTime.UtcNow;
    [Required, StringLength(32)] public string Channel { get; set; } = string.Empty;
    [Required, StringLength(100)] public string ReferenceNo { get; set; } = string.Empty;
    public Guid CommandId { get; set; }
    [MinLength(1), MaxLength(500)] public List<PostErpPaymentAllocationInput> Allocations { get; set; } = [];
}

public sealed class PostErpPaymentAllocationInput
{
    public Guid PayableId { get; set; }
    [Range(typeof(decimal), "0.01", "999999999999999999.99")] public decimal Amount { get; set; }
}

public sealed class ErpPaymentAllocationDto
{
    public Guid PayableId { get; set; }
    public string SourceType { get; set; } = string.Empty;
    public Guid SourceId { get; set; }
    public decimal Amount { get; set; }
}

public sealed class ErpPaymentDto
{
    public Guid Id { get; set; }
    public string PaymentNo { get; set; } = string.Empty;
    public Guid? RequestId { get; set; }
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public string CurrencyCode { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime PaidAt { get; set; }
    public string Channel { get; set; } = string.Empty;
    public string ReferenceNo { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<ErpPaymentAllocationDto> Allocations { get; set; } = [];
}
