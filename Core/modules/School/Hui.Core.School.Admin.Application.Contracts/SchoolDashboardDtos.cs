using Hui.Core.Paging;

namespace Hui.Core.School.Admin;

public sealed class SchoolAdminDashboardDto
{
    public Guid SchoolId { get; set; }
    public string SchoolName { get; set; } = string.Empty;
    public Guid? CurrentTermId { get; set; }
    public string? CurrentTermName { get; set; }
    public int DepartmentCount { get; set; }
    public int TeacherCount { get; set; }
    public int StudentCount { get; set; }
    public int CourseCount { get; set; }
    public int ActiveTeachingClassCount { get; set; }
    public int TodaySessionCount { get; set; }
    public int PendingLeaveCount { get; set; }
    public int UpcomingExamCount { get; set; }
    public int DormitoryBedCount { get; set; }
    public int OccupiedDormitoryBedCount { get; set; }
    public decimal DormitoryOccupancyRate { get; set; }
    public int DraftGradeCount { get; set; }
    public int SubmittedGradeCount { get; set; }
    public int PublishedGradeCount { get; set; }
}

public sealed class SchoolDepartmentStatsDto
{
    public Guid DepartmentId { get; set; }
    public string DepartmentCode { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public int MajorCount { get; set; }
    public int TeacherCount { get; set; }
    public int StudentCount { get; set; }
    public int CourseCount { get; set; }
    public int TeachingClassCount { get; set; }
}

public sealed class SchoolMajorStatsDto
{
    public Guid MajorId { get; set; }
    public Guid DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public string MajorCode { get; set; } = string.Empty;
    public string MajorName { get; set; } = string.Empty;
    public int StudentCount { get; set; }
    public int ClassCount { get; set; }
    public int PublishedGradeCount { get; set; }
    public decimal? AveragePublishedScore { get; set; }
}

public sealed class SchoolTermOperationDto
{
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public int OfferingCount { get; set; }
    public int TeachingClassCount { get; set; }
    public int EnrolledStudentCount { get; set; }
    public int ScheduleCount { get; set; }
    public int SessionCount { get; set; }
    public int CompletedSessionCount { get; set; }
    public int CancelledSessionCount { get; set; }
    public int AttendanceRecordCount { get; set; }
    public int ExamCount { get; set; }
    public int DraftGradeCount { get; set; }
    public int SubmittedGradeCount { get; set; }
    public int PublishedGradeCount { get; set; }
    public int PendingLeaveCount { get; set; }
}

public sealed class SchoolStudentWarningQuery
{
    public Guid SchoolId { get; set; }
    public Guid? TermId { get; set; }
    public int AbsenceThreshold { get; set; } = 3;
    public int FailedCourseThreshold { get; set; } = 2;
}

public sealed class SchoolStudentWarningDto
{
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string MajorName { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public int AbsenceCount { get; set; }
    public int FailedCourseCount { get; set; }
    public List<string> Reasons { get; set; } = [];
}

public sealed class SchoolStudentAcademicCourseDto
{
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public Guid TeachingClassId { get; set; }
    public string TeachingClassName { get; set; } = string.Empty;
    public string CourseCode { get; set; } = string.Empty;
    public string CourseName { get; set; } = string.Empty;
    public decimal Credits { get; set; }
    public string TeacherName { get; set; } = string.Empty;
    public decimal TotalScore { get; set; }
    public decimal? GradePoint { get; set; }
    public DateTime? PublishedAt { get; set; }
}

public sealed class SchoolStudentAcademicTermDto
{
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public int CourseCount { get; set; }
    public decimal Credits { get; set; }
    public decimal? AverageScore { get; set; }
    public decimal? WeightedGpa { get; set; }
    public int AbsenceCount { get; set; }
}

public sealed class SchoolStudentAcademicRecordDto
{
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string MajorName { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public int EnrollmentYear { get; set; }
    public DateOnly? EnrollmentDate { get; set; }
    public DateOnly? GraduationDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public int PublishedCourseCount { get; set; }
    public decimal PublishedCredits { get; set; }
    public decimal? AverageScore { get; set; }
    public decimal? WeightedGpa { get; set; }
    public int AbsenceCount { get; set; }
    public int LeaveCount { get; set; }
    public List<SchoolStudentAcademicTermDto> Terms { get; set; } = [];
    public List<SchoolStudentAcademicCourseDto> Courses { get; set; } = [];
}

public sealed class SchoolTeacherTeachingTermDto
{
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public int TeachingClassCount { get; set; }
    public int EnrollmentCount { get; set; }
    public int SessionCount { get; set; }
    public int CompletedSessionCount { get; set; }
    public int ExamCount { get; set; }
    public int PublishedGradeCount { get; set; }
    public decimal? AveragePublishedScore { get; set; }
}

public sealed class SchoolTeacherTeachingRecordDto
{
    public Guid TeacherId { get; set; }
    public string EmployeeNo { get; set; } = string.Empty;
    public string TeacherName { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string? Title { get; set; }
    public string Status { get; set; } = string.Empty;
    public int TeachingClassCount { get; set; }
    public int EnrollmentCount { get; set; }
    public int SessionCount { get; set; }
    public int CompletedSessionCount { get; set; }
    public int ExamCount { get; set; }
    public int PublishedGradeCount { get; set; }
    public decimal? AveragePublishedScore { get; set; }
    public List<SchoolTeacherTeachingTermDto> Terms { get; set; } = [];
}

public sealed class SchoolAdminClassDetailDto
{
    public Guid ClassId { get; set; }
    public string ClassCode { get; set; } = string.Empty;
    public string ClassName { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string MajorName { get; set; } = string.Empty;
    public string GradeName { get; set; } = string.Empty;
    public Guid? AdvisorTeacherId { get; set; }
    public string? AdvisorTeacherName { get; set; }
    public int StudentCount { get; set; }
    public int PendingLeaveCount { get; set; }
    public int WarningStudentCount { get; set; }
}

public sealed class SchoolAdminDepartmentDetailDto
{
    public Guid DepartmentId { get; set; }
    public string DepartmentCode { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public string DepartmentType { get; set; } = string.Empty;
    public int MajorCount { get; set; }
    public int TeacherCount { get; set; }
    public int StudentCount { get; set; }
    public int CourseCount { get; set; }
    public int TeachingClassCount { get; set; }
    public List<SchoolMajorStatsDto> Majors { get; set; } = [];
}

public sealed class SchoolTermTeachingClassQuery : PageRequest
{
    public Guid SchoolId { get; set; }
    public Guid? TermId { get; set; }
    public Guid? DepartmentId { get; set; }
    public Guid? TeacherId { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolTermTeachingClassDto
{
    public Guid TeachingClassId { get; set; }
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public Guid DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public string TeachingClassCode { get; set; } = string.Empty;
    public string TeachingClassName { get; set; } = string.Empty;
    public string CourseCode { get; set; } = string.Empty;
    public string CourseName { get; set; } = string.Empty;
    public Guid TeacherId { get; set; }
    public string TeacherName { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public int StudentCount { get; set; }
    public int SessionCount { get; set; }
    public int ExamCount { get; set; }
    public int GradeRecordedCount { get; set; }
    public string Status { get; set; } = string.Empty;
}
