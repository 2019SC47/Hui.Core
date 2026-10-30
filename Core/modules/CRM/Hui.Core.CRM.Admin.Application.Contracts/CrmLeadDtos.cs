using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.CRM.Admin;

public sealed class CrmLeadQuery : PageRequest
{
    [MaxLength(200)] public string? Keyword { get; set; }
    public Guid? OwnerUserId { get; set; }
}

public sealed class CrmOwnerQuery : PageRequest
{
    [MaxLength(200)] public string? Keyword { get; set; }
}

public sealed class SaveCrmLeadInput
{
    public Guid? Id { get; set; }
    [Range(1, int.MaxValue)] public int? ExpectedRevision { get; set; }
    [Required, MaxLength(200)] public string Title { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string CompanyName { get; set; } = string.Empty;
    [MaxLength(100)] public string? ContactName { get; set; }
    [MaxLength(50)] public string? ContactPhone { get; set; }
    public Guid OwnerUserId { get; set; }
    [MaxLength(2000)] public string? Description { get; set; }
}

public sealed class AddCrmActivityInput
{
    public Guid CommandId { get; set; }
    [Range(1, int.MaxValue)] public int ExpectedRevision { get; set; }
    [Required, MaxLength(2000)] public string Content { get; set; } = string.Empty;
    public DateTimeOffset OccurredAt { get; set; }
}

public sealed class CrmLeadDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string CompanyName { get; set; } = string.Empty;
    public string? ContactName { get; set; }
    public string? ContactPhone { get; set; }
    public Guid OwnerUserId { get; set; }
    public string? OwnerName { get; set; }
    public string? Description { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class CrmOwnerDto
{
    public Guid UserId { get; set; }
    public string EmployeeNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class CrmActivityDto
{
    public Guid Id { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime OccurredAt { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed record CrmLeadSaveResult(Guid Id, int Revision);
public sealed record CrmActivityResult(Guid Id, int LeadRevision, bool Replayed);
