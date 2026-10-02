using System.ComponentModel.DataAnnotations;
using Hui.Core.OA;
using Hui.Core.Paging;

namespace Hui.Core.OA.Admin;

public sealed class OaNoticeAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public short? Status { get; set; }
    public string? NoticeType { get; set; }
}

public sealed class SaveOaNoticeInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    [Required] public string Content { get; set; } = string.Empty;
    [Required, StringLength(30)] public string NoticeType { get; set; } = "GENERAL";
    public bool IsTop { get; set; }
    public DateTime? ExpireAt { get; set; }
    [MinLength(1)] public List<SaveOaNoticeTargetInput> Targets { get; set; } = [];
}

public sealed class SaveOaNoticeTargetInput
{
    [Required, StringLength(20)] public string TargetType { get; set; } = string.Empty;
    public Guid? TargetId { get; set; }
}

public class OaNoticeAdminDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string NoticeType { get; set; } = string.Empty;
    public short Status { get; set; }
    public bool IsTop { get; set; }
    public DateTime? PublishAt { get; set; }
    public DateTime? ExpireAt { get; set; }
    public int ReadCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class OaNoticeAdminDetailDto : OaNoticeAdminDto
{
    public string Content { get; set; } = string.Empty;
    public List<OaNoticeTargetAdminDto> Targets { get; set; } = [];
}

public sealed class OaNoticeTargetAdminDto
{
    public string TargetType { get; set; } = string.Empty;
    public Guid? TargetId { get; set; }
}

public sealed class SaveOaMeetingRoomInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [Required, StringLength(200)] public string Location { get; set; } = string.Empty;
    [Range(1, 10000)] public int Capacity { get; set; } = 1;
    [StringLength(1000)] public string? Equipment { get; set; }
    [StringLength(1000)] public string? Description { get; set; }
    public bool Enabled { get; set; } = true;
    public int Sort { get; set; }
}

public sealed class OaMeetingRoomAdminDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public string? Equipment { get; set; }
    public string? Description { get; set; }
    public bool Enabled { get; set; }
    public int Sort { get; set; }
}

public sealed class OaRequestAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public Guid? ApplicantUserId { get; set; }
    public short? Status { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public sealed class OaLeaveAdminDto : OaLeaveDto
{
    public Guid ApplicantUserId { get; set; }
    public string ApplicantName { get; set; } = string.Empty;
}

public sealed class OaTripAdminDto : OaTripDto
{
    public Guid ApplicantUserId { get; set; }
    public string ApplicantName { get; set; } = string.Empty;
}

public sealed class OaOvertimeAdminDto : OaOvertimeDto
{
    public Guid ApplicantUserId { get; set; }
    public string ApplicantName { get; set; } = string.Empty;
}

public sealed class OaExpenseAdminDto : OaExpenseDto
{
    public Guid ApplicantUserId { get; set; }
    public string ApplicantName { get; set; } = string.Empty;
}

