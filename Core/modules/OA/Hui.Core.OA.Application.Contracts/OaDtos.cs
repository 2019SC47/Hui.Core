using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaNoticeQuery : PageRequest
{
    public string? NoticeType { get; set; }
}

public class OaNoticeDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string NoticeType { get; set; } = string.Empty;
    public bool IsTop { get; set; }
    public DateTime? PublishAt { get; set; }
    public DateTime? ExpireAt { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class OaNoticeDetailDto : OaNoticeDto
{
    public string Content { get; set; } = string.Empty;
}

public sealed class OaScheduleQuery
{
    public DateTime? StartAt { get; set; }
    public DateTime? EndAt { get; set; }
}

public sealed class SaveOaScheduleInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    [StringLength(1000)] public string? Description { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public bool IsAllDay { get; set; }
    [Required, StringLength(30)] public string ScheduleType { get; set; } = "WORK";
    public DateTime? RemindAt { get; set; }
}

public sealed class OaScheduleDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public bool IsAllDay { get; set; }
    public string ScheduleType { get; set; } = string.Empty;
    public DateTime? RemindAt { get; set; }
}

public sealed class OaMeetingRoomDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public string? Equipment { get; set; }
    public string? Description { get; set; }
}

public sealed class OaMeetingAvailabilityQuery
{
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public int? MinCapacity { get; set; }
}

public sealed class OaMeetingQuery : PageRequest
{
    public DateTime? StartAt { get; set; }
    public DateTime? EndAt { get; set; }
    public short? Status { get; set; }
}

public sealed class SaveOaMeetingInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    public Guid? RoomId { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    [StringLength(2000)] public string? Description { get; set; }
    public List<Guid> MemberIds { get; set; } = [];
}

public class OaMeetingDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public int Revision { get; set; }
    public Guid OrganizerUserId { get; set; }
    public string? OrganizerName { get; set; }
    public Guid? RoomId { get; set; }
    public string? RoomName { get; set; }
    public string? RoomLocation { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public short Status { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class OaMeetingDetailDto : OaMeetingDto
{
    public string? Description { get; set; }
    public string? Minutes { get; set; }
    public List<OaMeetingMemberDto> Members { get; set; } = [];
}

public sealed class OaMeetingMemberDto
{
    public Guid UserId { get; set; }
    public string? UserName { get; set; }
    public string MemberType { get; set; } = string.Empty;
    public short AttendanceStatus { get; set; }
}

public sealed class OaRequestQuery : PageRequest
{
    public short? Status { get; set; }
}

public sealed class SaveOaLeaveInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(30)] public string LeaveType { get; set; } = OaLeaveTypes.Personal;
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    [Range(0.1, 99999)] public decimal DurationHours { get; set; }
    [Required, StringLength(1000)] public string Reason { get; set; } = string.Empty;
}

public class OaLeaveDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public string LeaveType { get; set; } = string.Empty;
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public decimal DurationHours { get; set; }
    public string Reason { get; set; } = string.Empty;
    public short Status { get; set; }
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
}

public sealed class SaveOaTripInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(200)] public string Destination { get; set; } = string.Empty;
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    [Required, StringLength(1000)] public string Reason { get; set; } = string.Empty;
    [Range(0, 999999999)] public decimal EstimatedAmount { get; set; }
}

public class OaTripDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public string Destination { get; set; } = string.Empty;
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public string Reason { get; set; } = string.Empty;
    public decimal EstimatedAmount { get; set; }
    public short Status { get; set; }
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
}

public sealed class SaveOaOvertimeInput
{
    public Guid? Id { get; set; }
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    [Range(1, 1000000)] public int DurationMinutes { get; set; }
    [Required, StringLength(20)] public string SettlementType { get; set; } = OaOvertimeSettlementTypes.TimeOff;
    [Required, StringLength(1000)] public string Reason { get; set; } = string.Empty;
    public int ExpectedRevision { get; set; }
}

public sealed class SubmitOaOvertimeInput
{
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
}

public class OaOvertimeDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public DateTime StartAt { get; set; }
    public DateTime EndAt { get; set; }
    public int DurationMinutes { get; set; }
    public string SettlementType { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public short Status { get; set; }
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class SaveOaExpenseInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(30)] public string ExpenseType { get; set; } = "GENERAL";
    [Required, StringLength(1000)] public string Reason { get; set; } = string.Empty;
    [MinLength(1)] public List<SaveOaExpenseItemInput> Items { get; set; } = [];
    public List<Guid> FileIds { get; set; } = [];
}

public sealed class SaveOaExpenseItemInput
{
    public DateTime ExpenseDate { get; set; }
    [Required, StringLength(30)] public string ExpenseType { get; set; } = "GENERAL";
    [Range(0.01, 999999999)] public decimal Amount { get; set; }
    [StringLength(500)] public string? Description { get; set; }
}

public class OaExpenseDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public string ExpenseType { get; set; } = string.Empty;
    public decimal TotalAmount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public short Status { get; set; }
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
    public List<OaExpenseItemDto> Items { get; set; } = [];
    public List<OaAttachmentDto> Attachments { get; set; } = [];
}

public sealed class OaExpenseItemDto
{
    public Guid Id { get; set; }
    public DateTime ExpenseDate { get; set; }
    public string ExpenseType { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? Description { get; set; }
}

public sealed class OaAttachmentDto
{
    public Guid RelationId { get; set; }
    public Guid FileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long FileSize { get; set; }
    public string ContentUrl { get; set; } = string.Empty;
}

public sealed class OaDashboardDto
{
    public long PendingTaskCount { get; set; }
    public long InitiatedCount { get; set; }
    public long PendingRequestCount { get; set; }
    public List<OaDashboardTaskDto> PendingTasks { get; set; } = [];
    public List<OaScheduleDto> TodaySchedules { get; set; } = [];
    public List<OaMeetingDto> UpcomingMeetings { get; set; } = [];
    public List<OaNoticeDto> LatestNotices { get; set; } = [];
}

public sealed class OaDashboardTaskDto
{
    public Guid Id { get; set; }
    public Guid InstanceId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public string CurrentStep { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

