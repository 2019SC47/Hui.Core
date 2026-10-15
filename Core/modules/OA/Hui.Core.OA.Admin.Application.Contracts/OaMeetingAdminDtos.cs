using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA.Admin;

public sealed class OaMeetingAdminQuery : PageRequest
{
    public Guid? RoomId { get; set; }
    public Guid? OrganizerUserId { get; set; }
    [Range(0, 2)] public short? Status { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public string? Keyword { get; set; }
}

public sealed class OaMeetingAdminDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid OrganizerUserId { get; set; }
    public string? OrganizerName { get; set; }
    public Guid? RoomId { get; set; }
    public string? RoomName { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public short Status { get; set; }
    public int Revision { get; set; }
    public string? Description { get; set; }
    public string? Minutes { get; set; }
    public List<Guid> MemberIds { get; set; } = [];
    public List<string?> MemberNames { get; set; } = [];
}

public sealed class CancelOaMeetingAdminInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public sealed class OaMeetingActionDto
{
    public Guid OperatorUserId { get; set; }
    public string? OperatorName { get; set; }
    public string Reason { get; set; } = string.Empty;
    public DateTime OccurredAt { get; set; }
}
