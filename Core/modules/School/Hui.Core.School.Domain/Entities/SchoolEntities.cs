using SqlSugar;

namespace Hui.Core.School.Entities;

[SugarTable("school_school")]
public class SchoolInfo
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "short_name", IsNullable = true)] public string? ShortName { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_campus")]
public class SchoolCampus
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "address", IsNullable = true)] public string? Address { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_department")]
public class SchoolDepartment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "parent_id", IsNullable = true)] public Guid? ParentId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "department_type")] public string DepartmentType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_major")]
public class SchoolMajor
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "department_id")] public Guid DepartmentId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "education_level")] public string EducationLevel { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "duration_years")] public int DurationYears { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_grade")]
public class SchoolGrade
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "entry_year")] public int EntryYear { get; set; }
    [SugarColumn(ColumnName = "graduation_year", IsNullable = true)] public int? GraduationYear { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_class")]
public class SchoolClass
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "department_id")] public Guid DepartmentId { get; set; }
    [SugarColumn(ColumnName = "major_id")] public Guid MajorId { get; set; }
    [SugarColumn(ColumnName = "grade_id")] public Guid GradeId { get; set; }
    [SugarColumn(ColumnName = "advisor_teacher_id", IsNullable = true)] public Guid? AdvisorTeacherId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_teacher")]
public class SchoolTeacher
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "department_id")] public Guid DepartmentId { get; set; }
    [SugarColumn(ColumnName = "employee_no")] public string EmployeeNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "gender", IsNullable = true)] public string? Gender { get; set; }
    [SugarColumn(ColumnName = "title", IsNullable = true)] public string? Title { get; set; }
    [SugarColumn(ColumnName = "phone", IsNullable = true)] public string? Phone { get; set; }
    [SugarColumn(ColumnName = "email", IsNullable = true)] public string? Email { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_student")]
public class SchoolStudent
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "department_id")] public Guid DepartmentId { get; set; }
    [SugarColumn(ColumnName = "major_id")] public Guid MajorId { get; set; }
    [SugarColumn(ColumnName = "grade_id")] public Guid GradeId { get; set; }
    [SugarColumn(ColumnName = "class_id")] public Guid ClassId { get; set; }
    [SugarColumn(ColumnName = "student_no")] public string StudentNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "gender", IsNullable = true)] public string? Gender { get; set; }
    [SugarColumn(ColumnName = "enrollment_year")] public int EnrollmentYear { get; set; }
    [SugarColumn(ColumnName = "academic_revision")] public int AcademicRevision { get; set; }
    [SugarColumn(ColumnName = "enrollment_date", IsNullable = true)] public DateOnly? EnrollmentDate { get; set; }
    [SugarColumn(ColumnName = "graduation_date", IsNullable = true)] public DateOnly? GraduationDate { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_term")]
public class SchoolTerm
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "academic_year")] public string AcademicYear { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "semester")] public short Semester { get; set; }
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "start_date")] public DateOnly StartDate { get; set; }
    [SugarColumn(ColumnName = "end_date")] public DateOnly EndDate { get; set; }
    [SugarColumn(ColumnName = "is_current")] public bool IsCurrent { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_course")]
public class SchoolCourse
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "department_id", IsNullable = true)] public Guid? DepartmentId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "credits")] public decimal Credits { get; set; }
    [SugarColumn(ColumnName = "total_hours")] public int TotalHours { get; set; }
    [SugarColumn(ColumnName = "course_type")] public string CourseType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "assessment_method")] public string AssessmentMethod { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_classroom")]
public class SchoolClassroom
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "campus_id")] public Guid CampusId { get; set; }
    [SugarColumn(ColumnName = "building_name")] public string BuildingName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "room_no")] public string RoomNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "capacity")] public int Capacity { get; set; }
    [SugarColumn(ColumnName = "classroom_type", IsNullable = true)] public string? ClassroomType { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_course_offering")]
public class SchoolCourseOffering
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "term_id")] public Guid TermId { get; set; }
    [SugarColumn(ColumnName = "department_id")] public Guid DepartmentId { get; set; }
    [SugarColumn(ColumnName = "course_id")] public Guid CourseId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "capacity")] public int Capacity { get; set; }
    [SugarColumn(ColumnName = "start_week")] public int StartWeek { get; set; }
    [SugarColumn(ColumnName = "end_week")] public int EndWeek { get; set; }
    [SugarColumn(ColumnName = "enrollment_enabled")] public bool EnrollmentEnabled { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_teaching_class")]
public class SchoolTeachingClass
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "term_id")] public Guid TermId { get; set; }
    [SugarColumn(ColumnName = "offering_id")] public Guid OfferingId { get; set; }
    [SugarColumn(ColumnName = "teacher_id")] public Guid TeacherId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "capacity")] public int Capacity { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_teaching_class_student")]
public class SchoolTeachingClassStudent
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "teaching_class_id")] public Guid TeachingClassId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "enrolled_at")] public DateTime EnrolledAt { get; set; }
    [SugarColumn(ColumnName = "dropped_at", IsNullable = true)] public DateTime? DroppedAt { get; set; }
}

[SugarTable("school_schedule")]
public class SchoolSchedule
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "term_id")] public Guid TermId { get; set; }
    [SugarColumn(ColumnName = "teaching_class_id")] public Guid TeachingClassId { get; set; }
    [SugarColumn(ColumnName = "teacher_id")] public Guid TeacherId { get; set; }
    [SugarColumn(ColumnName = "classroom_id")] public Guid ClassroomId { get; set; }
    [SugarColumn(ColumnName = "day_of_week")] public short DayOfWeek { get; set; }
    [SugarColumn(ColumnName = "start_section")] public int StartSection { get; set; }
    [SugarColumn(ColumnName = "end_section")] public int EndSection { get; set; }
    [SugarColumn(ColumnName = "start_week")] public int StartWeek { get; set; }
    [SugarColumn(ColumnName = "end_week")] public int EndWeek { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_dormitory_building")]
public class SchoolDormitoryBuilding
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "campus_id")] public Guid CampusId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "gender_limit")] public string GenderLimit { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_dormitory_room")]
public class SchoolDormitoryRoom
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "building_id")] public Guid BuildingId { get; set; }
    [SugarColumn(ColumnName = "room_no")] public string RoomNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "floor")] public int Floor { get; set; }
    [SugarColumn(ColumnName = "gender_limit")] public string GenderLimit { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_dormitory_bed")]
public class SchoolDormitoryBed
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "room_id")] public Guid RoomId { get; set; }
    [SugarColumn(ColumnName = "bed_no")] public string BedNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; } = true;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_dormitory_assignment")]
public class SchoolDormitoryAssignment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "bed_id")] public Guid BedId { get; set; }
    [SugarColumn(ColumnName = "check_in_date")] public DateOnly CheckInDate { get; set; }
    [SugarColumn(ColumnName = "check_out_date", IsNullable = true)] public DateOnly? CheckOutDate { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
    [SugarColumn(ColumnName = "check_out_remark", IsNullable = true)] public string? CheckOutRemark { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}
