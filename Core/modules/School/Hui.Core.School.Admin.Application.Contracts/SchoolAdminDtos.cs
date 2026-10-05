using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School.Admin;

public class SchoolAdminQuery : PageRequest
{
    public Guid? Id { get; set; }
    public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public class SchoolScopedAdminQuery : SchoolAdminQuery
{
    public Guid? SchoolId { get; set; }
}

public sealed class SchoolDepartmentAdminQuery : SchoolScopedAdminQuery
{
    public Guid? ParentId { get; set; }
    public string? DepartmentType { get; set; }
}

public sealed class SchoolMajorAdminQuery : SchoolScopedAdminQuery
{
    public Guid? DepartmentId { get; set; }
}

public sealed class SchoolClassAdminQuery : SchoolScopedAdminQuery
{
    public Guid? DepartmentId { get; set; }
    public Guid? MajorId { get; set; }
    public Guid? GradeId { get; set; }
}

public sealed class SchoolTermAdminQuery : SchoolScopedAdminQuery
{
    public bool? IsCurrent { get; set; }
}

public sealed class SchoolCourseAdminQuery : SchoolScopedAdminQuery
{
    public Guid? DepartmentId { get; set; }
}

public sealed class SchoolClassroomAdminQuery : SchoolScopedAdminQuery
{
    public Guid? CampusId { get; set; }
}

public sealed class SchoolTeacherAdminQuery : SchoolScopedAdminQuery
{
    public Guid? DepartmentId { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolStudentAdminQuery : SchoolScopedAdminQuery
{
    public Guid? DepartmentId { get; set; }
    public Guid? MajorId { get; set; }
    public Guid? GradeId { get; set; }
    public Guid? ClassId { get; set; }
    public string? Status { get; set; }
}

public abstract class SchoolAdminDtoBase
{
    public Guid Id { get; set; }
    public bool Enabled { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SchoolDto : SchoolAdminDtoBase
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? ShortName { get; set; }
}

public sealed class SchoolOptionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public decimal? Credits { get; set; }
}

public sealed class SchoolCampusDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Address { get; set; }
}

public sealed class SchoolDepartmentDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string DepartmentType { get; set; } = string.Empty;
    public int Sort { get; set; }
}

public sealed class SchoolMajorDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string EducationLevel { get; set; } = string.Empty;
    public int DurationYears { get; set; }
}

public sealed class SchoolGradeDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int EntryYear { get; set; }
    public int? GraduationYear { get; set; }
}

public sealed class SchoolClassDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public Guid MajorId { get; set; }
    public string MajorName { get; set; } = string.Empty;
    public Guid GradeId { get; set; }
    public string GradeName { get; set; } = string.Empty;
    public Guid? AdvisorTeacherId { get; set; }
    public string? AdvisorTeacherName { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class SchoolTermDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public string AcademicYear { get; set; } = string.Empty;
    public short Semester { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsCurrent { get; set; }
}

public sealed class SchoolCourseDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid? DepartmentId { get; set; }
    public string? DepartmentName { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public decimal Credits { get; set; }
    public int TotalHours { get; set; }
    public string CourseType { get; set; } = string.Empty;
    public string AssessmentMethod { get; set; } = string.Empty;
}

public sealed class SchoolClassroomDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid CampusId { get; set; }
    public string CampusName { get; set; } = string.Empty;
    public string BuildingName { get; set; } = string.Empty;
    public string RoomNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public string? ClassroomType { get; set; }
}

public sealed class SchoolTeacherDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public string EmployeeNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Gender { get; set; }
    public string? Title { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class SchoolStudentDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public Guid MajorId { get; set; }
    public string MajorName { get; set; } = string.Empty;
    public Guid GradeId { get; set; }
    public string GradeName { get; set; } = string.Empty;
    public Guid ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public string StudentNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Gender { get; set; }
    public int EnrollmentYear { get; set; }
    public DateOnly? EnrollmentDate { get; set; }
    public DateOnly? GraduationDate { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class SaveSchoolInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(40)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [StringLength(100)] public string? ShortName { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolCampusInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    [Required, StringLength(40)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [StringLength(300)] public string? Address { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolDepartmentInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid? ParentId { get; set; }
    [Required, StringLength(40)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Required, StringLength(20)] public string DepartmentType { get; set; } = "COLLEGE";
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolMajorInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid DepartmentId { get; set; }
    [Required, StringLength(40)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Required, StringLength(30)] public string EducationLevel { get; set; } = "UNDERGRADUATE";
    [Range(1, 10)] public int DurationYears { get; set; } = 4;
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolGradeInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    [Required, StringLength(40)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [Range(1900, 3000)] public int EntryYear { get; set; }
    [Range(1900, 3000)] public int? GraduationYear { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolClassInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid DepartmentId { get; set; }
    public Guid MajorId { get; set; }
    public Guid GradeId { get; set; }
    public Guid? AdvisorTeacherId { get; set; }
    [Required, StringLength(40)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolTermInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    [Required, StringLength(20)] public string AcademicYear { get; set; } = string.Empty;
    [Range(1, 4)] public short Semester { get; set; }
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsCurrent { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolCourseInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid? DepartmentId { get; set; }
    [Required, StringLength(40)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Range(0, 99)] public decimal Credits { get; set; }
    [Range(0, 1000)] public int TotalHours { get; set; }
    [Required, StringLength(30)] public string CourseType { get; set; } = "REQUIRED";
    [Required, StringLength(30)] public string AssessmentMethod { get; set; } = "EXAM";
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolClassroomInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid CampusId { get; set; }
    [Required, StringLength(100)] public string BuildingName { get; set; } = string.Empty;
    [Required, StringLength(50)] public string RoomNo { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Range(0, 10000)] public int Capacity { get; set; }
    [StringLength(30)] public string? ClassroomType { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolTeacherInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid DepartmentId { get; set; }
    [Required, StringLength(40)] public string EmployeeNo { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [StringLength(16)] public string? Gender { get; set; }
    [StringLength(100)] public string? Title { get; set; }
    [StringLength(40)] public string? Phone { get; set; }
    [StringLength(150)] public string? Email { get; set; }
    [Required, StringLength(20)] public string Status { get; set; } = "ACTIVE";
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolStudentInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid DepartmentId { get; set; }
    public Guid MajorId { get; set; }
    public Guid GradeId { get; set; }
    public Guid ClassId { get; set; }
    [Required, StringLength(40)] public string StudentNo { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [StringLength(16)] public string? Gender { get; set; }
    [Range(1900, 3000)] public int EnrollmentYear { get; set; }
    public DateOnly? EnrollmentDate { get; set; }
    public DateOnly? GraduationDate { get; set; }
    [Required, StringLength(20)] public string Status { get; set; } = "ACTIVE";
    public bool Enabled { get; set; } = true;
}

public sealed class SchoolCourseOfferingAdminQuery : SchoolScopedAdminQuery
{
    public Guid? TermId { get; set; }
    public Guid? DepartmentId { get; set; }
    public Guid? CourseId { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolTeachingClassAdminQuery : SchoolScopedAdminQuery
{
    public Guid? TermId { get; set; }
    public Guid? OfferingId { get; set; }
    public Guid? TeacherId { get; set; }
    public bool? EnrollmentEnabled { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolScheduleAdminQuery : SchoolScopedAdminQuery
{
    public Guid? TermId { get; set; }
    public Guid? TeachingClassId { get; set; }
    public Guid? TeacherId { get; set; }
    public Guid? ClassroomId { get; set; }
    public short? DayOfWeek { get; set; }
}

public sealed class SchoolEnrollmentAdminQuery : SchoolAdminQuery
{
    public Guid? TeachingClassId { get; set; }
    public Guid? StudentId { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolCourseOfferingDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public Guid DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public Guid CourseId { get; set; }
    public string CourseCode { get; set; } = string.Empty;
    public string CourseName { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public int StartWeek { get; set; }
    public int EndWeek { get; set; }
    public bool EnrollmentEnabled { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SchoolTeachingClassDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public Guid OfferingId { get; set; }
    public string OfferingCode { get; set; } = string.Empty;
    public string OfferingName { get; set; } = string.Empty;
    public Guid TeacherId { get; set; }
    public string TeacherNo { get; set; } = string.Empty;
    public string TeacherName { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SchoolTeachingClassOptionDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid OfferingId { get; set; }
    public string OfferingCode { get; set; } = string.Empty;
    public string OfferingName { get; set; } = string.Empty;
    public bool EnrollmentEnabled { get; set; }
    public Guid TeacherId { get; set; }
    public string TeacherNo { get; set; } = string.Empty;
    public string TeacherName { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class SchoolScheduleDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public Guid TeachingClassId { get; set; }
    public string TeachingClassCode { get; set; } = string.Empty;
    public string TeachingClassName { get; set; } = string.Empty;
    public Guid TeacherId { get; set; }
    public string TeacherNo { get; set; } = string.Empty;
    public string TeacherName { get; set; } = string.Empty;
    public Guid ClassroomId { get; set; }
    public string ClassroomCode { get; set; } = string.Empty;
    public string ClassroomName { get; set; } = string.Empty;
    public short DayOfWeek { get; set; }
    public int StartSection { get; set; }
    public int EndSection { get; set; }
    public int StartWeek { get; set; }
    public int EndWeek { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}


public sealed class SchoolEnrollmentDto
{
    public Guid Id { get; set; }
    public Guid TeachingClassId { get; set; }
    public string TeachingClassCode { get; set; } = string.Empty;
    public string TeachingClassName { get; set; } = string.Empty;
    public Guid OfferingId { get; set; }
    public string OfferingCode { get; set; } = string.Empty;
    public string OfferingName { get; set; } = string.Empty;
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime EnrolledAt { get; set; }
    public DateTime? DroppedAt { get; set; }
}

public sealed class SaveSchoolCourseOfferingInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid DepartmentId { get; set; }
    public Guid CourseId { get; set; }
    [Required, StringLength(50)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Range(0, 10000)] public int Capacity { get; set; }
    [Range(1, 60)] public int StartWeek { get; set; } = 1;
    [Range(1, 60)] public int EndWeek { get; set; } = 18;
    public bool EnrollmentEnabled { get; set; }
    [Required, StringLength(20)] public string Status { get; set; } = "DRAFT";
}

public sealed class SaveSchoolTeachingClassInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid OfferingId { get; set; }
    public Guid TeacherId { get; set; }
    [Required, StringLength(50)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Range(0, 10000)] public int Capacity { get; set; }
    [Required, StringLength(20)] public string Status { get; set; } = "ACTIVE";
}

public sealed class SaveSchoolScheduleInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public Guid TeachingClassId { get; set; }
    public Guid TeacherId { get; set; }
    public Guid ClassroomId { get; set; }
    [Range(1, 7)] public short DayOfWeek { get; set; }
    [Range(1, 30)] public int StartSection { get; set; }
    [Range(1, 30)] public int EndSection { get; set; }
    [Range(1, 60)] public int StartWeek { get; set; }
    [Range(1, 60)] public int EndWeek { get; set; }
}

public sealed class SaveSchoolEnrollmentInput
{
    public Guid TeachingClassId { get; set; }
    public Guid StudentId { get; set; }
}

public sealed class SchoolDormitoryBuildingAdminQuery : SchoolScopedAdminQuery
{
    public Guid? CampusId { get; set; }
}

public sealed class SchoolDormitoryRoomAdminQuery : SchoolScopedAdminQuery
{
    public Guid? BuildingId { get; set; }
}

public sealed class SchoolDormitoryBedAdminQuery : SchoolScopedAdminQuery
{
    public Guid? RoomId { get; set; }
    public bool? AvailableOnly { get; set; }
}

public sealed class SchoolDormitoryAssignmentAdminQuery : SchoolScopedAdminQuery
{
    public Guid? StudentId { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? RoomId { get; set; }
    public string? Status { get; set; }
}

public sealed class SchoolDormitoryBuildingDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid CampusId { get; set; }
    public string CampusName { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string GenderLimit { get; set; } = string.Empty;
}

public sealed class SchoolDormitoryRoomDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid BuildingId { get; set; }
    public string BuildingName { get; set; } = string.Empty;
    public string RoomNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Floor { get; set; }
    public string GenderLimit { get; set; } = string.Empty;
}

public sealed class SchoolDormitoryBedDto : SchoolAdminDtoBase
{
    public Guid SchoolId { get; set; }
    public Guid RoomId { get; set; }
    public Guid BuildingId { get; set; }
    public string BuildingName { get; set; } = string.Empty;
    public string RoomNo { get; set; } = string.Empty;
    public string BedNo { get; set; } = string.Empty;
    public bool Occupied { get; set; }
}

public sealed class SchoolDormitoryBuildingOptionDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid CampusId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class SchoolDormitoryRoomOptionDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid BuildingId { get; set; }
    public string BuildingName { get; set; } = string.Empty;
    public string RoomNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class SchoolDormitoryBedOptionDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid BuildingId { get; set; }
    public Guid RoomId { get; set; }
    public string BuildingName { get; set; } = string.Empty;
    public string RoomNo { get; set; } = string.Empty;
    public string BedNo { get; set; } = string.Empty;
}

public sealed class SchoolDormitoryAssignmentDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public Guid BedId { get; set; }
    public string BuildingName { get; set; } = string.Empty;
    public string RoomNo { get; set; } = string.Empty;
    public string BedNo { get; set; } = string.Empty;
    public DateOnly CheckInDate { get; set; }
    public DateOnly? CheckOutDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Remark { get; set; }
    public string? CheckOutRemark { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveSchoolDormitoryBuildingInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid CampusId { get; set; }
    [Required, StringLength(40)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Required, StringLength(16)] public string GenderLimit { get; set; } = "MIXED";
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolDormitoryRoomInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid BuildingId { get; set; }
    [Required, StringLength(40)] public string RoomNo { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Range(-5, 200)] public int Floor { get; set; } = 1;
    [Required, StringLength(16)] public string GenderLimit { get; set; } = "MIXED";
    public bool Enabled { get; set; } = true;
}

public sealed class SaveSchoolDormitoryBedInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid RoomId { get; set; }
    [Required, StringLength(30)] public string BedNo { get; set; } = string.Empty;
    public bool Enabled { get; set; } = true;
}

public sealed class AssignSchoolDormitoryInput
{
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    public Guid BedId { get; set; }
    public DateOnly CheckInDate { get; set; }
    [StringLength(500)] public string? Remark { get; set; }
}

public sealed class TransferSchoolDormitoryInput
{
    public Guid AssignmentId { get; set; }
    public Guid NewBedId { get; set; }
    public DateOnly TransferDate { get; set; }
    [StringLength(500)] public string? Remark { get; set; }
}

public sealed class CheckoutSchoolDormitoryInput
{
    public Guid AssignmentId { get; set; }
    public DateOnly CheckOutDate { get; set; }
    [StringLength(500)] public string? Remark { get; set; }
}
