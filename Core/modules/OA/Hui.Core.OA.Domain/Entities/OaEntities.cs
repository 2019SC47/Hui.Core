using SqlSugar;

namespace Hui.Core.OA.Entities;

[SugarTable("oa_notice")]
public class OaNotice
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "content")] public string Content { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "notice_type")] public string NoticeType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "is_top")] public bool IsTop { get; set; }
    [SugarColumn(ColumnName = "publish_at", IsNullable = true)] public DateTime? PublishAt { get; set; }
    [SugarColumn(ColumnName = "expire_at", IsNullable = true)] public DateTime? ExpireAt { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_notice_target")]
public class OaNoticeTarget
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "notice_id")] public Guid NoticeId { get; set; }
    [SugarColumn(ColumnName = "target_type")] public string TargetType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "target_id", IsNullable = true)] public Guid? TargetId { get; set; }
}

[SugarTable("oa_notice_read")]
public class OaNoticeRead
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "notice_id")] public Guid NoticeId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "read_at")] public DateTime ReadAt { get; set; }
}

[SugarTable("oa_schedule")]
public class OaSchedule
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "start_at")] public DateTime StartAt { get; set; }
    [SugarColumn(ColumnName = "end_at")] public DateTime EndAt { get; set; }
    [SugarColumn(ColumnName = "is_all_day")] public bool IsAllDay { get; set; }
    [SugarColumn(ColumnName = "schedule_type")] public string ScheduleType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "remind_at", IsNullable = true)] public DateTime? RemindAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_meeting_room")]
public class OaMeetingRoom
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "location")] public string Location { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "capacity")] public int Capacity { get; set; }
    [SugarColumn(ColumnName = "equipment", IsNullable = true)] public string? Equipment { get; set; }
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_meeting")]
public class OaMeeting
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "organizer_user_id")] public Guid OrganizerUserId { get; set; }
    [SugarColumn(ColumnName = "room_id", IsNullable = true)] public Guid? RoomId { get; set; }
    [SugarColumn(ColumnName = "start_at")] public DateTime StartAt { get; set; }
    [SugarColumn(ColumnName = "end_at")] public DateTime EndAt { get; set; }
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "minutes", IsNullable = true)] public string? Minutes { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("oa_meeting_member")]
public class OaMeetingMember
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "meeting_id")] public Guid MeetingId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "member_type")] public string MemberType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "attendance_status")] public short AttendanceStatus { get; set; }
}

[SugarTable("oa_leave_request")]
public class OaLeaveRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "request_no")] public string RequestNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "applicant_user_id")] public Guid ApplicantUserId { get; set; }
    [SugarColumn(ColumnName = "department_id", IsNullable = true)] public Guid? DepartmentId { get; set; }
    [SugarColumn(ColumnName = "leave_type")] public string LeaveType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "start_at")] public DateTime StartAt { get; set; }
    [SugarColumn(ColumnName = "end_at")] public DateTime EndAt { get; set; }
    [SugarColumn(ColumnName = "duration_hours")] public decimal DurationHours { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "workflow_instance_id", IsNullable = true)] public Guid? WorkflowInstanceId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "canceled_at", IsNullable = true)] public DateTime? CanceledAt { get; set; }
}

[SugarTable("oa_trip_request")]
public class OaTripRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "request_no")] public string RequestNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "applicant_user_id")] public Guid ApplicantUserId { get; set; }
    [SugarColumn(ColumnName = "department_id", IsNullable = true)] public Guid? DepartmentId { get; set; }
    [SugarColumn(ColumnName = "destination")] public string Destination { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "start_at")] public DateTime StartAt { get; set; }
    [SugarColumn(ColumnName = "end_at")] public DateTime EndAt { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "estimated_amount")] public decimal EstimatedAmount { get; set; }
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "workflow_instance_id", IsNullable = true)] public Guid? WorkflowInstanceId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "canceled_at", IsNullable = true)] public DateTime? CanceledAt { get; set; }
}

[SugarTable("oa_expense_request")]
public class OaExpenseRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "request_no")] public string RequestNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "applicant_user_id")] public Guid ApplicantUserId { get; set; }
    [SugarColumn(ColumnName = "department_id", IsNullable = true)] public Guid? DepartmentId { get; set; }
    [SugarColumn(ColumnName = "expense_type")] public string ExpenseType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "total_amount")] public decimal TotalAmount { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "workflow_instance_id", IsNullable = true)] public Guid? WorkflowInstanceId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "canceled_at", IsNullable = true)] public DateTime? CanceledAt { get; set; }
}

[SugarTable("oa_expense_item")]
public class OaExpenseItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "request_id")] public Guid RequestId { get; set; }
    [SugarColumn(ColumnName = "expense_date")] public DateTime ExpenseDate { get; set; }
    [SugarColumn(ColumnName = "expense_type")] public string ExpenseType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
}

