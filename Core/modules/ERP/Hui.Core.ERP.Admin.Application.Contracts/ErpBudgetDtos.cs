using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.ERP.Admin;

public sealed class ErpBudgetQuery : PageRequest
{
    public Guid? ProjectId { get; set; }
    public int? Year { get; set; }
    public string? Status { get; set; }
}

public sealed class SaveErpBudgetInput
{
    public Guid? Id { get; set; }
    public Guid? ProjectId { get; set; }
    [Range(2000, 2100)] public int Year { get; set; } = DateTime.UtcNow.Year;
    [Required, StringLength(3)] public string CurrencyCode { get; set; } = "CNY";
    public DateTime DocumentDate { get; set; } = DateTime.UtcNow.Date;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [MinLength(1), MaxLength(500)] public List<SaveErpBudgetLineInput> Lines { get; set; } = [];
}

public sealed class SaveErpBudgetLineInput
{
    [Required, StringLength(50)] public string SubjectCode { get; set; } = string.Empty;
    [Required, StringLength(16)] public string Period { get; set; } = "ANNUAL";
    [Range(typeof(decimal), "0", "999999999999999999.99")] public decimal ApprovedAmount { get; set; }
}

public sealed class ErpBudgetDto
{
    public Guid Id { get; set; }
    public string DocumentNo { get; set; } = string.Empty;
    public DateTime DocumentDate { get; set; }
    public Guid? ProjectId { get; set; }
    public string? ProjectNo { get; set; }
    public string? ProjectName { get; set; }
    public int Year { get; set; }
    public int VersionNo { get; set; }
    public string CurrencyCode { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public decimal ApprovedAmount { get; set; }
    public decimal ReservedAmount { get; set; }
    public decimal ExecutedAmount { get; set; }
    public decimal AvailableAmount => ApprovedAmount - ReservedAmount - ExecutedAmount;
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public List<ErpBudgetLineDto> Lines { get; set; } = [];
}

public sealed class ErpBudgetLineDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public string SubjectCode { get; set; } = string.Empty;
    public string Period { get; set; } = string.Empty;
    public decimal ApprovedAmount { get; set; }
    public decimal ReservedAmount { get; set; }
    public decimal ExecutedAmount { get; set; }
    public decimal AvailableAmount => ApprovedAmount - ReservedAmount - ExecutedAmount;
    public int Revision { get; set; }
}

public sealed class ChangeErpBudgetStatusInput
{
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class ReserveErpBudgetInput
{
    public Guid CommandId { get; set; }
    [Required, StringLength(32)] public string BizType { get; set; } = string.Empty;
    public Guid BizItemId { get; set; }
    [Range(typeof(decimal), "0.01", "999999999999999999.99")] public decimal Amount { get; set; }
}

public sealed class ChangeErpBudgetCommitmentInput
{
    public Guid CommandId { get; set; }
    [Range(typeof(decimal), "0.01", "999999999999999999.99")] public decimal Amount { get; set; }
}

public sealed class ErpBudgetCommitmentDto
{
    public Guid Id { get; set; }
    public Guid BudgetLineId { get; set; }
    public string BizType { get; set; } = string.Empty;
    public Guid BizItemId { get; set; }
    public decimal Amount { get; set; }
    public decimal ExecutedAmount { get; set; }
    public decimal ReleasedAmount { get; set; }
    public decimal RemainingAmount => Amount - ExecutedAmount - ReleasedAmount;
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ErpBudgetCommitmentQuery : PageRequest
{
    public string? BizType { get; set; }
    public string? Status { get; set; }
}

public sealed class ErpBudgetFlowDto
{
    public Guid Id { get; set; }
    public Guid BudgetLineId { get; set; }
    public Guid? CommitmentId { get; set; }
    public Guid CommandId { get; set; }
    public string EventType { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public Guid OperatorUserId { get; set; }
    public DateTime OccurredAt { get; set; }
}

public sealed class ErpBudgetFlowQuery : PageRequest
{
    public string? EventType { get; set; }
}
