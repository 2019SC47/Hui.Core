using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaVisitorRequestQuery : PageRequest
{
    public short? Status { get; set; }
    public string? ExecutionStatus { get; set; }
}

public sealed class OaVisitorHostOptionDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
}

public sealed class SaveOaVisitorRequestInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(100)] public string VisitorName { get; set; } = string.Empty;
    [StringLength(100)] public string? Contact { get; set; }
    public Guid HostEmployeeId { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    [Required, StringLength(500)] public string Purpose { get; set; } = string.Empty;
    public int ExpectedRevision { get; set; }
}

public sealed class SubmitOaVisitorRequestInput
{
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class ConfirmOaVisitorVisitInput
{
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
}

public class OaVisitorRequestDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public string VisitorName { get; set; } = string.Empty;
    public string? Contact { get; set; }
    public Guid HostEmployeeId { get; set; }
    public string HostEmployeeName { get; set; } = string.Empty;
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public string Purpose { get; set; } = string.Empty;
    public short Status { get; set; }
    public string ExecutionStatus { get; set; } = string.Empty;
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
    public DateTime? ArrivedAt { get; set; }
    public DateTime? LeftAt { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}
