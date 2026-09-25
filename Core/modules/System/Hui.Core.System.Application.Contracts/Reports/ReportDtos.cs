using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.System.Reports;

public sealed class CreateReportInput
{
    [Required]
    [StringLength(64)]
    public string TargetType { get; set; } = string.Empty;

    public Guid TargetId { get; set; }

    [Required]
    [StringLength(500)]
    public string Reason { get; set; } = string.Empty;
}

public sealed class ReportQuery : PageRequest
{
    public string? TargetType { get; set; }
    public short? Status { get; set; }
    public Guid? ReporterUserId { get; set; }
}

public sealed class ReportDto
{
    public Guid Id { get; set; }
    public Guid ReporterUserId { get; set; }
    public string TargetType { get; set; } = string.Empty;
    public Guid TargetId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public short Status { get; set; }
    public string? Result { get; set; }
    public Guid? HandledBy { get; set; }
    public DateTime? HandledAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class HandleReportInput
{
    [Range(ReportStatuses.Resolved, ReportStatuses.Rejected)]
    public short Status { get; set; }

    [StringLength(500)]
    public string? Result { get; set; }
}
