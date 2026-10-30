using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School.Admin;

public sealed class SchoolClassSessionQuery : SchoolScopedAdminQuery
{
    public Guid? TermId { get; set; }
    public Guid? TeachingClassId { get; set; }
    public DateOnly? Date { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolAttendanceQuery : SchoolAdminQuery
{
    public Guid? SessionId { get; set; }
    public Guid? StudentId { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolLeaveQuery : SchoolScopedAdminQuery
{
    public Guid? StudentId { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolExamQuery : SchoolScopedAdminQuery
{
    public Guid? TermId { get; set; }
    public Guid? TeachingClassId { get; set; }
    public string? ExamType { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolCourseGradeQuery : SchoolScopedAdminQuery
{
    public Guid? TermId { get; set; }
    public Guid? TeachingClassId { get; set; }
    public Guid? StudentId { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolClassSessionDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid TeachingClassId { get; set; }
    public string TeachingClassCode { get; set; } = string.Empty;
    public string TeachingClassName { get; set; } = string.Empty;
    public Guid? ScheduleId { get; set; }
    public DateOnly SessionDate { get; set; }
    public Guid TeacherId { get; set; }
    public string TeacherNo { get; set; } = string.Empty;
    public string TeacherName { get; set; } = string.Empty;
    public Guid ClassroomId { get; set; }
    public string ClassroomCode { get; set; } = string.Empty;
    public string ClassroomName { get; set; } = string.Empty;
    public int StartSection { get; set; }
    public int EndSection { get; set; }
    public string Status { get; set; } = string.Empty;
    public string SourceType { get; set; } = string.Empty;
    public string? Topic { get; set; }
}

public sealed class SchoolClassSessionOptionDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid TeachingClassId { get; set; }
    public DateOnly SessionDate { get; set; }
    public int StartSection { get; set; }
    public int EndSection { get; set; }
    public string? Topic { get; set; }
}

public sealed class SchoolAttendanceDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid SessionId { get; set; }
    public Guid TermId { get; set; }
    public Guid TeachingClassId { get; set; }
    public string TeachingClassCode { get; set; } = string.Empty;
    public string TeachingClassName { get; set; } = string.Empty;
    public DateOnly SessionDate { get; set; }
    public int StartSection { get; set; }
    public int EndSection { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Remark { get; set; }
    public Guid? RecordedByTeacherId { get; set; }
    public string? RecordedByTeacherName { get; set; }
    public DateTime RecordedAt { get; set; }
}

public sealed class SchoolLeaveDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    public string? StudentNo { get; set; }
    public string? StudentName { get; set; }
    public string LeaveType { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime AppliedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
}

public sealed class SchoolLeaveApprovalDto
{
    public Guid Id { get; set; }
    public Guid LeaveRequestId { get; set; }
    public int StepNo { get; set; }
    public Guid ReviewerTeacherId { get; set; }
    public string ReviewerTeacherName { get; set; } = string.Empty;
    public string Decision { get; set; } = string.Empty;
    public string? Comment { get; set; }
    public DateTime ActedAt { get; set; }
}


public sealed class SchoolExamDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid TeachingClassId { get; set; }
    public string TeachingClassCode { get; set; } = string.Empty;
    public string TeachingClassName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ExamType { get; set; } = string.Empty;
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
    public Guid? ClassroomId { get; set; }
    public string? ClassroomCode { get; set; }
    public string? ClassroomName { get; set; }
    public Guid? InvigilatorTeacherId { get; set; }
    public string? InvigilatorTeacherNo { get; set; }
    public string? InvigilatorTeacherName { get; set; }
    public decimal MaxScore { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class SchoolExamScoreDto
{
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public decimal? Score { get; set; }
    public string? Remark { get; set; }
}

public sealed class SchoolGradeSchemeDto
{
    public Guid SchoolId { get; set; }
    public Guid TeachingClassId { get; set; }
    public decimal UsualWeight { get; set; }
    public decimal MidtermWeight { get; set; }
    public decimal FinalWeight { get; set; }
    public bool IsDefault { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SchoolGradeChangeLogDto
{
    public Guid Id { get; set; }
    public Guid GradeId { get; set; }
    public decimal OldUsualScore { get; set; }
    public decimal OldMidtermScore { get; set; }
    public decimal OldFinalScore { get; set; }
    public decimal OldTotalScore { get; set; }
    public decimal NewUsualScore { get; set; }
    public decimal NewMidtermScore { get; set; }
    public decimal NewFinalScore { get; set; }
    public decimal NewTotalScore { get; set; }
    public string Reason { get; set; } = string.Empty;
    public Guid ChangedByTeacherId { get; set; }
    public string ChangedByTeacherName { get; set; } = string.Empty;
    public DateTime ChangedAt { get; set; }
}


public sealed class SchoolCourseGradeDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid TeachingClassId { get; set; }
    public Guid StudentId { get; set; }
    public string? StudentNo { get; set; }
    public string? StudentName { get; set; }
    public string? TeachingClassName { get; set; }
    public decimal UsualScore { get; set; }
    public decimal MidtermScore { get; set; }
    public decimal FinalScore { get; set; }
    public decimal TotalScore { get; set; }
    public decimal? GradePoint { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? SubmittedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
}

public sealed class SaveSchoolClassSessionInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid TeachingClassId { get; set; }
    public Guid? ScheduleId { get; set; }
    public DateOnly SessionDate { get; set; }
    public Guid TeacherId { get; set; }
    public Guid ClassroomId { get; set; }
    [Range(1, 30)] public int StartSection { get; set; }
    [Range(1, 30)] public int EndSection { get; set; }
    [Required, StringLength(20)] public string Status { get; set; } = "SCHEDULED";
    [Required, StringLength(20)] public string SourceType { get; set; } = "MANUAL";
    [StringLength(200)] public string? Topic { get; set; }
}

public sealed class GenerateSchoolClassSessionsInput
{
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid? TeachingClassId { get; set; }
}

public sealed class SaveSchoolAttendanceInput
{
    public Guid SessionId { get; set; }
    public Guid StudentId { get; set; }
    [Required, StringLength(20)] public string Status { get; set; } = "NORMAL";
    [StringLength(300)] public string? Remark { get; set; }
    public Guid? RecordedByTeacherId { get; set; }
}

// 考勤更正与撤销：变更流水按 session + student 追溯，撤销删除当前记录行但保留流水。
public sealed class SchoolAttendanceChangeQuery : SchoolAdminQuery
{
    public Guid SessionId { get; set; }
    public Guid? StudentId { get; set; }
}

public sealed class SchoolAttendanceChangeLogDto
{
    public Guid Id { get; set; }
    public Guid SessionId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string OldStatus { get; set; } = string.Empty;
    public string NewStatus { get; set; } = string.Empty;
    public string? OldRemark { get; set; }
    public string? NewRemark { get; set; }
    public string Reason { get; set; } = string.Empty;
    public Guid ChangedByTeacherId { get; set; }
    public string ChangedByTeacherName { get; set; } = string.Empty;
    public DateTime ChangedAt { get; set; }
}

public sealed class CorrectSchoolAttendanceInput
{
    public Guid SessionId { get; set; }
    public Guid StudentId { get; set; }
    [Required, StringLength(20)] public string Status { get; set; } = "NORMAL";
    [StringLength(300)] public string? Remark { get; set; }
    public Guid ChangedByTeacherId { get; set; }
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public sealed class RevokeSchoolAttendanceInput
{
    public Guid SessionId { get; set; }
    public Guid StudentId { get; set; }
    public Guid ChangedByTeacherId { get; set; }
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public sealed class SaveSchoolLeaveInput
{
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    [Required, StringLength(30)] public string LeaveType { get; set; } = "PERSONAL";
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    [Required, StringLength(1000)] public string Reason { get; set; } = string.Empty;
}

public sealed class ReviewSchoolLeaveInput
{
    public Guid ReviewerTeacherId { get; set; }
    public bool Approved { get; set; }
    [StringLength(500)] public string? Comment { get; set; }
}

public sealed class SaveSchoolExamInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid TeachingClassId { get; set; }
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Required, StringLength(30)] public string ExamType { get; set; } = "FINAL";
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
    public Guid? ClassroomId { get; set; }
    public Guid? InvigilatorTeacherId { get; set; }
    [Range(1, 1000)] public decimal MaxScore { get; set; } = 100;
    [Required, StringLength(20)] public string Status { get; set; } = "DRAFT";
}

public sealed class SaveSchoolExamScoreInput
{
    public Guid ExamId { get; set; }
    public Guid StudentId { get; set; }
    [Range(0, 1000)] public decimal Score { get; set; }
    [StringLength(300)] public string? Remark { get; set; }
}

public sealed class SaveSchoolGradeSchemeInput
{
    public Guid SchoolId { get; set; }
    public Guid TeachingClassId { get; set; }
    [Range(0, 100)] public decimal UsualWeight { get; set; }
    [Range(0, 100)] public decimal MidtermWeight { get; set; }
    [Range(0, 100)] public decimal FinalWeight { get; set; }
}

public class SaveSchoolCourseGradeInput
{
    public Guid TeachingClassId { get; set; }
    public Guid StudentId { get; set; }
    [Range(0, 100)] public decimal UsualScore { get; set; }
    [Range(0, 100)] public decimal MidtermScore { get; set; }
    [Range(0, 100)] public decimal FinalScore { get; set; }
    [Range(0, 20)] public decimal? GradePoint { get; set; }
}

public sealed class CorrectSchoolCourseGradeInput : SaveSchoolCourseGradeInput
{
    public Guid ChangedByTeacherId { get; set; }
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}
