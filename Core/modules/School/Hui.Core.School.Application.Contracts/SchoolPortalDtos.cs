using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School;

public sealed class SchoolIdentityDto
{
    public Guid SchoolId { get; set; }
    public string SchoolName { get; set; } = string.Empty;
    public string SubjectType { get; set; } = string.Empty;
    public Guid SubjectId { get; set; }
    public string Number { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class SchoolMeDto
{
    public List<SchoolIdentityDto> Identities { get; set; } = [];
}

public sealed class SchoolStudentDashboardDto
{
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? CurrentTermName { get; set; }
    public int TodayClassCount { get; set; }
    public int PendingLeaveCount { get; set; }
    public int AbsenceCount { get; set; }
    public string? Dormitory { get; set; }
}

public sealed class SchoolTeacherDashboardDto
{
    public Guid SchoolId { get; set; }
    public Guid TeacherId { get; set; }
    public string EmployeeNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? CurrentTermName { get; set; }
    public int ActiveTeachingClassCount { get; set; }
    public int TodayClassCount { get; set; }
    public int PendingLeaveCount { get; set; }
    public int UpcomingExamCount { get; set; }
}

public sealed class SchoolDateRangeQuery
{
    public Guid? SchoolId { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
}

public class SchoolPortalPageQuery : PageRequest
{
    public Guid? SchoolId { get; set; }
    public Guid? TermId { get; set; }
}

public sealed class SchoolStudentAttendanceQuery : SchoolPortalPageQuery
{
    public string? Status { get; set; }
}

public sealed class SchoolStudentLeaveQuery : SchoolPortalPageQuery
{
    public string? Status { get; set; }
}

public sealed class SchoolTeacherTeachingClassQuery : SchoolPortalPageQuery
{
    public string? Status { get; set; }
}

public sealed class SchoolTeacherLeaveQuery : SchoolPortalPageQuery
{
    public string? Status { get; set; }
}

public sealed class SchoolPortalScheduleDto
{
    public Guid SessionId { get; set; }
    public Guid TeachingClassId { get; set; }
    public DateOnly SessionDate { get; set; }
    public int StartSection { get; set; }
    public int EndSection { get; set; }
    public string TeachingClassName { get; set; } = string.Empty;
    public string CourseName { get; set; } = string.Empty;
    public string TeacherName { get; set; } = string.Empty;
    public string ClassroomName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
}

public sealed class SchoolStudentAttendanceDto
{
    public Guid Id { get; set; }
    public Guid SessionId { get; set; }
    public DateOnly SessionDate { get; set; }
    public string CourseName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Remark { get; set; }
}

public class SchoolStudentLeaveDto
{
    public Guid Id { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string LeaveType { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public sealed class SaveStudentLeaveInput
{
    public Guid? SchoolId { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    [Required, StringLength(30)] public string LeaveType { get; set; } = "PERSONAL";
    [Required, StringLength(1000)] public string Reason { get; set; } = string.Empty;
}

public sealed class SchoolStudentExamDto
{
    public Guid Id { get; set; }
    public Guid TeachingClassId { get; set; }
    public string CourseName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ExamType { get; set; } = string.Empty;
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
    public string? ClassroomName { get; set; }
    public decimal MaxScore { get; set; }
    public decimal? Score { get; set; }
}

public sealed class SchoolStudentGradeDto
{
    public Guid Id { get; set; }
    public Guid TeachingClassId { get; set; }
    public string CourseName { get; set; } = string.Empty;
    public decimal UsualScore { get; set; }
    public decimal MidtermScore { get; set; }
    public decimal FinalScore { get; set; }
    public decimal TotalScore { get; set; }
    public decimal? GradePoint { get; set; }
    public DateTime? PublishedAt { get; set; }
}

public sealed class SchoolDormitoryInfoDto
{
    public Guid AssignmentId { get; set; }
    public string BuildingName { get; set; } = string.Empty;
    public string RoomName { get; set; } = string.Empty;
    public string BedNo { get; set; } = string.Empty;
    public DateOnly CheckInDate { get; set; }
    public DateOnly? CheckOutDate { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class SchoolTeacherTeachingClassDto
{
    public Guid Id { get; set; }
    public Guid TermId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CourseName { get; set; } = string.Empty;
    public int StudentCount { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class SchoolSessionStudentAttendanceDto
{
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string Status { get; set; } = "NORMAL";
    public string? Remark { get; set; }
}

public sealed class SaveTeacherAttendanceBatchInput
{
    public Guid? SchoolId { get; set; }
    public Guid SessionId { get; set; }
    [Required] public List<SaveTeacherAttendanceItemInput> Items { get; set; } = [];
}

public sealed class SaveTeacherAttendanceItemInput
{
    public Guid StudentId { get; set; }
    [Required, StringLength(20)] public string Status { get; set; } = "NORMAL";
    [StringLength(500)] public string? Remark { get; set; }
}

public sealed class SchoolTeacherLeaveDto : SchoolStudentLeaveDto
{
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
}

public sealed class ReviewTeacherLeaveInput
{
    public Guid? SchoolId { get; set; }
    public bool Approved { get; set; }
    [StringLength(500)] public string? Comment { get; set; }
}

public sealed class SchoolTeacherExamDto
{
    public Guid Id { get; set; }
    public Guid TeachingClassId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string ExamType { get; set; } = string.Empty;
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
    public decimal MaxScore { get; set; }
}

public sealed class SchoolTeacherExamScoreDto
{
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public decimal? Score { get; set; }
    public string? Remark { get; set; }
}

public sealed class SchoolTeacherGradeQuery : SchoolPortalPageQuery
{
    public Guid? TeachingClassId { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolTeacherCourseGradeDto
{
    public Guid? Id { get; set; }
    public Guid TeachingClassId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public decimal UsualScore { get; set; }
    public decimal MidtermScore { get; set; }
    public decimal FinalScore { get; set; }
    public decimal TotalScore { get; set; }
    public decimal? GradePoint { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class SaveTeacherCourseGradeInput
{
    public Guid? SchoolId { get; set; }
    public Guid TeachingClassId { get; set; }
    public Guid StudentId { get; set; }
    [Range(0, 100)] public decimal UsualScore { get; set; }
    [Range(0, 100)] public decimal MidtermScore { get; set; }
    [Range(0, 100)] public decimal FinalScore { get; set; }
    [Range(0, 10)] public decimal? GradePoint { get; set; }
}

public sealed class SubmitTeacherGradesInput
{
    public Guid? SchoolId { get; set; }
    public Guid TeachingClassId { get; set; }
}

public sealed class SaveTeacherExamScoresInput
{
    public Guid? SchoolId { get; set; }
    public Guid ExamId { get; set; }
    [Required] public List<SaveTeacherExamScoreItemInput> Items { get; set; } = [];
}

public sealed class SaveTeacherExamScoreItemInput
{
    public Guid StudentId { get; set; }
    public decimal Score { get; set; }
    [StringLength(500)] public string? Remark { get; set; }
}

public sealed class SchoolStudentAcademicOverviewDto
{
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string MajorName { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public string? CurrentTermName { get; set; }
    public int PublishedCourseCount { get; set; }
    public decimal TotalCredits { get; set; }
    public decimal? AverageScore { get; set; }
    public decimal? WeightedGpa { get; set; }
    public int AbsenceCount { get; set; }
    public int LateCount { get; set; }
    public int LeaveCount { get; set; }
    public int PendingLeaveCount { get; set; }
    public SchoolDormitoryInfoDto? Dormitory { get; set; }
}

public sealed class SchoolStudentTermGradeSummaryDto
{
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public int CourseCount { get; set; }
    public decimal TotalCredits { get; set; }
    public decimal? AverageScore { get; set; }
    public decimal? WeightedGpa { get; set; }
    public decimal GpaCredits { get; set; }
}

public sealed class SchoolTeacherTeachingClassDetailDto
{
    public Guid Id { get; set; }
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CourseCode { get; set; } = string.Empty;
    public string CourseName { get; set; } = string.Empty;
    public decimal Credits { get; set; }
    public int Capacity { get; set; }
    public int StudentCount { get; set; }
    public int StartWeek { get; set; }
    public int EndWeek { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class SchoolTeacherTeachingClassStudentDto
{
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public string MajorName { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
}

public sealed class SchoolTeacherTeachingClassStatsDto
{
    public Guid TeachingClassId { get; set; }
    public int StudentCount { get; set; }
    public int SessionCount { get; set; }
    public int CompletedSessionCount { get; set; }
    public int AttendanceRecordCount { get; set; }
    public int AbsenceCount { get; set; }
    public int LateCount { get; set; }
    public int LeaveCount { get; set; }
    public int ExamCount { get; set; }
    public int DraftGradeCount { get; set; }
    public int SubmittedGradeCount { get; set; }
    public int PublishedGradeCount { get; set; }
    public decimal? AveragePublishedScore { get; set; }
}

public sealed class SchoolStudentCourseDetailDto
{
    public Guid TeachingClassId { get; set; }
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public string TeachingClassCode { get; set; } = string.Empty;
    public string TeachingClassName { get; set; } = string.Empty;
    public string CourseCode { get; set; } = string.Empty;
    public string CourseName { get; set; } = string.Empty;
    public decimal Credits { get; set; }
    public string CourseType { get; set; } = string.Empty;
    public string AssessmentMethod { get; set; } = string.Empty;
    public Guid TeacherId { get; set; }
    public string TeacherName { get; set; } = string.Empty;
    public string? TeacherTitle { get; set; }
    public int SessionCount { get; set; }
    public int CompletedSessionCount { get; set; }
    public int AttendanceCount { get; set; }
    public int AbsenceCount { get; set; }
    public int LateCount { get; set; }
    public int LeaveCount { get; set; }
    public SchoolStudentGradeDto? PublishedGrade { get; set; }
    public List<SchoolPortalScheduleDto> Sessions { get; set; } = [];
    public List<SchoolStudentExamDto> Exams { get; set; } = [];
}

public sealed class SchoolTeacherStudentLeaveBriefDto
{
    public Guid Id { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string LeaveType { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
}

public sealed class SchoolTeacherStudentAttendanceBriefDto
{
    public Guid SessionId { get; set; }
    public DateOnly SessionDate { get; set; }
    public int StartSection { get; set; }
    public int EndSection { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Remark { get; set; }
}

public sealed class SchoolTeacherStudentExamBriefDto
{
    public Guid ExamId { get; set; }
    public string ExamName { get; set; } = string.Empty;
    public string ExamType { get; set; } = string.Empty;
    public DateTime StartTime { get; set; }
    public decimal MaxScore { get; set; }
    public decimal? Score { get; set; }
}

public sealed class SchoolTeacherStudentDetailDto
{
    public Guid TeachingClassId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public string MajorName { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public string StudentStatus { get; set; } = string.Empty;
    public string EnrollmentStatus { get; set; } = string.Empty;
    public int SessionCount { get; set; }
    public int AttendanceCount { get; set; }
    public int AbsenceCount { get; set; }
    public int LateCount { get; set; }
    public int LeaveCount { get; set; }
    public SchoolTeacherCourseGradeDto? CourseGrade { get; set; }
    public List<SchoolTeacherStudentAttendanceBriefDto> Attendance { get; set; } = [];
    public List<SchoolTeacherStudentExamBriefDto> Exams { get; set; } = [];
    public List<SchoolTeacherStudentLeaveBriefDto> Leaves { get; set; } = [];
}

public sealed class SchoolAdvisorClassSummaryDto
{
    public Guid ClassId { get; set; }
    public string ClassCode { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public string MajorName { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public int StudentCount { get; set; }
    public int PendingLeaveCount { get; set; }
    public int WarningStudentCount { get; set; }
}

public sealed class SchoolAdvisorDashboardDto
{
    public Guid SchoolId { get; set; }
    public Guid TeacherId { get; set; }
    public string TeacherName { get; set; } = string.Empty;
    public string? CurrentTermName { get; set; }
    public int ClassCount { get; set; }
    public int StudentCount { get; set; }
    public int PendingLeaveCount { get; set; }
    public int WarningStudentCount { get; set; }
    public List<SchoolAdvisorClassSummaryDto> Classes { get; set; } = [];
}

public sealed class SchoolPortalTodoDto
{
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? ReferenceId { get; set; }
    public DateTime? DueAt { get; set; }
}

public sealed class SchoolStudentTodayDto
{
    public DateOnly Date { get; set; }
    public List<SchoolPortalScheduleDto> Courses { get; set; } = [];
    public List<SchoolPortalTodoDto> Todos { get; set; } = [];
}

public sealed class SchoolTeacherTodaySessionDto
{
    public Guid SessionId { get; set; }
    public Guid TeachingClassId { get; set; }
    public string TeachingClassName { get; set; } = string.Empty;
    public string CourseName { get; set; } = string.Empty;
    public string ClassroomName { get; set; } = string.Empty;
    public int StartSection { get; set; }
    public int EndSection { get; set; }
    public string Status { get; set; } = string.Empty;
    public int StudentCount { get; set; }
    public int AttendanceRecordedCount { get; set; }
    public bool AttendanceComplete { get; set; }
}

public sealed class SchoolTeacherTodayDto
{
    public DateOnly Date { get; set; }
    public List<SchoolTeacherTodaySessionDto> Courses { get; set; } = [];
    public List<SchoolPortalTodoDto> Todos { get; set; } = [];
}

public sealed class SchoolTeacherGradeDistributionDto
{
    public Guid TeachingClassId { get; set; }
    public int StudentCount { get; set; }
    public int RecordedCount { get; set; }
    public int UnrecordedCount { get; set; }
    public int DraftCount { get; set; }
    public int SubmittedCount { get; set; }
    public int PublishedCount { get; set; }
    public decimal? AverageScore { get; set; }
    public decimal? HighestScore { get; set; }
    public decimal? LowestScore { get; set; }
    public int ExcellentCount { get; set; }
    public int GoodCount { get; set; }
    public int MediumCount { get; set; }
    public int PassCount { get; set; }
    public int FailCount { get; set; }
}

public sealed class SchoolTeacherAttendanceTrendItemDto
{
    public Guid SessionId { get; set; }
    public DateOnly SessionDate { get; set; }
    public int StartSection { get; set; }
    public int EndSection { get; set; }
    public string Status { get; set; } = string.Empty;
    public int StudentCount { get; set; }
    public int RecordedCount { get; set; }
    public int UnrecordedCount { get; set; }
    public int NormalCount { get; set; }
    public int LateCount { get; set; }
    public int EarlyCount { get; set; }
    public int AbsentCount { get; set; }
    public int LeaveCount { get; set; }
}

