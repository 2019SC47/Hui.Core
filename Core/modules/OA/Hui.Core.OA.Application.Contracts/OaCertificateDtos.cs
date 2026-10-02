using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaCertificateLoanQuery : PageRequest
{
    public short? Status { get; set; }
    public string? ExecutionStatus { get; set; }
}

public sealed class OaCertificateOptionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public DateTime? ExpiresOn { get; set; }
}

public sealed class SaveOaCertificateLoanInput
{
    public Guid? Id { get; set; }
    public Guid CertificateId { get; set; }
    public DateTime ExpectedReturnAt { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class SubmitOaCertificateLoanInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class ConfirmOaCertificateLoanInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaCertificateLoanDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public Guid CertificateId { get; set; }
    public string CertificateCode { get; set; } = string.Empty;
    public string CertificateName { get; set; } = string.Empty;
    public DateTime? ExpiresOn { get; set; }
    public DateTime ExpectedReturnAt { get; set; }
    public short Status { get; set; }
    public string ExecutionStatus { get; set; } = string.Empty;
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
    public DateTime? BorrowedAt { get; set; }
    public Guid? BorrowedByUserId { get; set; }
    public DateTime? ReturnedAt { get; set; }
    public Guid? ReturnedByUserId { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}
