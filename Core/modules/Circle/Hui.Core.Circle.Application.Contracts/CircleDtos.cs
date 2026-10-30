using System.ComponentModel.DataAnnotations;

namespace Hui.Core.Circle;

public class SaveCircleInput
{
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [StringLength(1000)] public string? Description { get; set; }
    public Guid? AvatarFileId { get; set; }
    public Guid? CoverFileId { get; set; }
    public string Visibility { get; set; } = CircleVisibilities.Public;
    public string JoinPolicy { get; set; } = CircleJoinPolicies.Open;
}

public sealed class CreateCircleInput : SaveCircleInput
{
    [Required, StringLength(64, MinimumLength = 3)] public string Code { get; set; } = string.Empty;
}

public sealed class UpdateCircleInput : SaveCircleInput
{
    public int ExpectedRevision { get; set; }
}

public sealed class CircleStateCommandInput
{
    public int ExpectedRevision { get; set; }
}

public sealed class TransferCircleOwnerInput
{
    public Guid NewOwnerUserId { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class CircleListQuery
{
    [StringLength(100)] public string? Keyword { get; set; }
    public bool JoinedOnly { get; set; }
    public DateTime? BeforeCreatedAt { get; set; }
    public Guid? BeforeId { get; set; }
    [Range(1, CircleLimits.MaxPageSize)] public int Limit { get; set; } = 20;
}

public sealed class CircleDto
{
    public Guid Id { get; set; }
    public Guid OwnerUserId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? AvatarFileId { get; set; }
    public Guid? CoverFileId { get; set; }
    public string Visibility { get; set; } = string.Empty;
    public string JoinPolicy { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int MemberCount { get; set; }
    public int Revision { get; set; }
    public bool IsMember { get; set; }
    public string? MyRole { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class CircleCursorResultDto
{
    public List<CircleDto> Items { get; set; } = [];
    public DateTime? NextBeforeCreatedAt { get; set; }
    public Guid? NextBeforeId { get; set; }
    public bool HasMore { get; set; }
}

public sealed class CircleJoinInput
{
    [StringLength(500)] public string? Message { get; set; }
}

public sealed class CircleJoinResultDto
{
    public string State { get; set; } = string.Empty;
    public Guid? RequestId { get; set; }
}

public sealed class CircleMemberDto
{
    public Guid UserId { get; set; }
    public string RoleCode { get; set; } = string.Empty;
    public DateTime JoinedAt { get; set; }
}

public sealed class CircleMemberListQuery
{
    public DateTime? BeforeJoinedAt { get; set; }
    public Guid? BeforeUserId { get; set; }
    [Range(1, CircleLimits.MaxPageSize)] public int Limit { get; set; } = 20;
}

public sealed class CircleMemberCursorResultDto
{
    public List<CircleMemberDto> Items { get; set; } = [];
    public DateTime? NextBeforeJoinedAt { get; set; }
    public Guid? NextBeforeUserId { get; set; }
    public bool HasMore { get; set; }
}

public sealed class AddCircleMemberInput
{
    public Guid UserId { get; set; }
    public string RoleCode { get; set; } = CircleMemberRoles.Member;
}

public sealed class ChangeCircleMemberRoleInput
{
    [Required] public string RoleCode { get; set; } = CircleMemberRoles.Member;
}

public sealed class CircleJoinRequestDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? Message { get; set; }
    public string Status { get; set; } = string.Empty;
    public Guid? HandledBy { get; set; }
    public DateTime? HandledAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ReviewCircleJoinRequestInput
{
    public bool Approve { get; set; }
}

public sealed class CircleRecountInput
{
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}
