using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaSealRequestQuery : PageRequest
{
    public short? Status { get; set; }
    public string? ExecutionStatus { get; set; }
}

public sealed class OaSealOptionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class SaveOaSealRequestInput
{
    public Guid? Id { get; set; }
    public Guid SealId { get; set; }
    [Required, StringLength(200)] public string DocumentTitle { get; set; } = string.Empty;
    [Range(1, 1000)] public int Copies { get; set; }
    [Required, StringLength(1000)] public string Purpose { get; set; } = string.Empty;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class SubmitOaSealRequestInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public class OaSealRequestDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public Guid SealId { get; set; }
    public string SealCode { get; set; } = string.Empty;
    public string SealName { get; set; } = string.Empty;
    public string DocumentTitle { get; set; } = string.Empty;
    public int Copies { get; set; }
    public string Purpose { get; set; } = string.Empty;
    public short Status { get; set; }
    public string ExecutionStatus { get; set; } = string.Empty;
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
    public DateTime? UsedAt { get; set; }
    public Guid? UsedBy { get; set; }
    public int? ActualCopies { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}
