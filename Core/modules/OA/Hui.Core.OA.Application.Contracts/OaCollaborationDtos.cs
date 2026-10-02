using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaProjectQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? Status { get; set; }
}

public sealed class CreateOaProjectInput
{
    [Required, StringLength(50)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(200)] public string Name { get; set; } = string.Empty;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    [MaxLength(200)] public List<Guid> MemberUserIds { get; set; } = [];
}

public sealed class OaProjectDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid OwnerUserId { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<OaProjectMemberDto> Members { get; set; } = [];
}

public sealed class OaProjectMemberDto
{
    public Guid UserId { get; set; }
    public string Role { get; set; } = string.Empty;
}

public sealed class UpdateOaProjectMembersInput
{
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [MaxLength(200)] public List<Guid> MemberUserIds { get; set; } = [];
}

public sealed class OaTaskQuery : PageRequest
{
    public string? Status { get; set; }
    public Guid? AssigneeUserId { get; set; }
}

public sealed class CreateOaTaskInput
{
    public Guid? ParentId { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? AssigneeUserId { get; set; }
    public DateTime? DueAt { get; set; }
}

public sealed class UpdateOaTaskInput
{
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    public Guid? ParentId { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? AssigneeUserId { get; set; }
    public DateTime? DueAt { get; set; }
}

public sealed class CompleteOaTaskInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaTaskDto
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public Guid? ParentId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? AssigneeUserId { get; set; }
    public DateTime? DueAt { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public Guid? CompletedBy { get; set; }
    public DateTime? CompletedAt { get; set; }
}
