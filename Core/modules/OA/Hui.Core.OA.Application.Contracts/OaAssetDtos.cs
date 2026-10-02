using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaAssetLoanQuery : PageRequest
{
    public short? Status { get; set; }
    public string? ExecutionStatus { get; set; }
}

public sealed class OaAssetOptionDto
{
    public Guid Id { get; set; }
    public string AssetNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Specification { get; set; }
}

public sealed class SaveOaAssetLoanInput
{
    public Guid? Id { get; set; }
    public Guid AssetId { get; set; }
    [Required, StringLength(1000)] public string Purpose { get; set; } = string.Empty;
    public DateTime ExpectedReturnAt { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class SubmitOaAssetLoanInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class ConfirmOaAssetLoanInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public class OaAssetLoanDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public Guid AssetId { get; set; }
    public string AssetNo { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public string Purpose { get; set; } = string.Empty;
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
