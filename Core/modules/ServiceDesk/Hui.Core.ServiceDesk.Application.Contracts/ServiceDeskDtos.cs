using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.ServiceDesk;

public sealed class CreateServiceDeskRequestInput
{
    public Guid CommandId { get; set; }
    [Required, MaxLength(200)] public string Title { get; set; } = string.Empty;
    [MaxLength(2000)] public string? Description { get; set; }
}

public sealed class ServiceDeskRequestQuery : PageRequest
{
    [MaxLength(200)] public string? Keyword { get; set; }
    [MaxLength(20)] public string? Status { get; set; }
    public Guid? AssigneeUserId { get; set; }
    public Guid? RequesterUserId { get; set; }
}

public sealed class ServiceDeskRequestDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Status { get; set; } = string.Empty;
    public Guid RequesterUserId { get; set; }
    public string? RequesterName { get; set; }
    public Guid? AssigneeUserId { get; set; }
    public string? AssigneeName { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class ServiceDeskNoteDto
{
    public Guid Id { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public Guid? AssigneeUserId { get; set; }
    public int RequestRevision { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed record ServiceDeskCreateResult(Guid Id, int Revision, bool Replayed);
