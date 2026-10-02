using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaCirculationQuery : PageRequest
{
    public string? Status { get; set; }
}

public sealed class OaCirculationDto
{
    public Guid Id { get; set; }
    public Guid DocumentId { get; set; }
    public Guid RevisionId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? DocumentNo { get; set; }
    public string Direction { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime? DueAt { get; set; }
    public DateTime? ReceivedAt { get; set; }
    public DateTime? ReadAt { get; set; }
    public DateTime? AcknowledgedAt { get; set; }
    public string? Comment { get; set; }
    public string Content { get; set; } = string.Empty;
    public int VersionNo { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class AcknowledgeOaCirculationInput
{
    public Guid RevisionId { get; set; }
    public Guid CommandId { get; set; }
    [StringLength(500)] public string? Comment { get; set; }
}
