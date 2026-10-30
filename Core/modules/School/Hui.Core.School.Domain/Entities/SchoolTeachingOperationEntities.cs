using SqlSugar;

namespace Hui.Core.School.Entities;

[SugarTable("school_class_session")]
public class SchoolClassSession
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "term_id")] public Guid TermId { get; set; }
    [SugarColumn(ColumnName = "teaching_class_id")] public Guid TeachingClassId { get; set; }
    [SugarColumn(ColumnName = "schedule_id", IsNullable = true)] public Guid? ScheduleId { get; set; }
    [SugarColumn(ColumnName = "session_date")] public DateOnly SessionDate { get; set; }
    [SugarColumn(ColumnName = "teacher_id")] public Guid TeacherId { get; set; }
    [SugarColumn(ColumnName = "classroom_id")] public Guid ClassroomId { get; set; }
    [SugarColumn(ColumnName = "start_section")] public int StartSection { get; set; }
    [SugarColumn(ColumnName = "end_section")] public int EndSection { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "source_type")] public string SourceType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "topic", IsNullable = true)] public string? Topic { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_attendance_record")]
public class SchoolAttendanceRecord
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "session_id")] public Guid SessionId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
    [SugarColumn(ColumnName = "recorded_by_teacher_id", IsNullable = true)] public Guid? RecordedByTeacherId { get; set; }
    [SugarColumn(ColumnName = "recorded_at")] public DateTime RecordedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_leave_request")]
public class SchoolLeaveRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "leave_type")] public string LeaveType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "start_date")] public DateOnly StartDate { get; set; }
    [SugarColumn(ColumnName = "end_date")] public DateOnly EndDate { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "applied_at")] public DateTime AppliedAt { get; set; }
    [SugarColumn(ColumnName = "reviewed_at", IsNullable = true)] public DateTime? ReviewedAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_leave_approval")]
public class SchoolLeaveApproval
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "leave_request_id")] public Guid LeaveRequestId { get; set; }
    [SugarColumn(ColumnName = "step_no")] public int StepNo { get; set; }
    [SugarColumn(ColumnName = "reviewer_teacher_id")] public Guid ReviewerTeacherId { get; set; }
    [SugarColumn(ColumnName = "decision")] public string Decision { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "comment", IsNullable = true)] public string? Comment { get; set; }
    [SugarColumn(ColumnName = "acted_at")] public DateTime ActedAt { get; set; }
}

[SugarTable("school_exam")]
public class SchoolExam
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "term_id")] public Guid TermId { get; set; }
    [SugarColumn(ColumnName = "teaching_class_id")] public Guid TeachingClassId { get; set; }
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "exam_type")] public string ExamType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "start_time")] public DateTime StartTime { get; set; }
    [SugarColumn(ColumnName = "end_time")] public DateTime EndTime { get; set; }
    [SugarColumn(ColumnName = "classroom_id", IsNullable = true)] public Guid? ClassroomId { get; set; }
    [SugarColumn(ColumnName = "invigilator_teacher_id", IsNullable = true)] public Guid? InvigilatorTeacherId { get; set; }
    [SugarColumn(ColumnName = "max_score")] public decimal MaxScore { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_exam_score")]
public class SchoolExamScore
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "exam_id")] public Guid ExamId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "score")] public decimal Score { get; set; }
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("school_grade_scheme")]
public class SchoolGradeScheme
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "teaching_class_id")] public Guid TeachingClassId { get; set; }
    [SugarColumn(ColumnName = "usual_weight")] public decimal UsualWeight { get; set; }
    [SugarColumn(ColumnName = "midterm_weight")] public decimal MidtermWeight { get; set; }
    [SugarColumn(ColumnName = "final_weight")] public decimal FinalWeight { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_course_grade")]
public class SchoolCourseGrade
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "term_id")] public Guid TermId { get; set; }
    [SugarColumn(ColumnName = "teaching_class_id")] public Guid TeachingClassId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "usual_score")] public decimal UsualScore { get; set; }
    [SugarColumn(ColumnName = "midterm_score")] public decimal MidtermScore { get; set; }
    [SugarColumn(ColumnName = "final_score")] public decimal FinalScore { get; set; }
    [SugarColumn(ColumnName = "total_score")] public decimal TotalScore { get; set; }
    [SugarColumn(ColumnName = "grade_point", IsNullable = true)] public decimal? GradePoint { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "submitted_at", IsNullable = true)] public DateTime? SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_grade_change_log")]
public class SchoolGradeChangeLog
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "grade_id")] public Guid GradeId { get; set; }
    [SugarColumn(ColumnName = "old_usual_score")] public decimal OldUsualScore { get; set; }
    [SugarColumn(ColumnName = "old_midterm_score")] public decimal OldMidtermScore { get; set; }
    [SugarColumn(ColumnName = "old_final_score")] public decimal OldFinalScore { get; set; }
    [SugarColumn(ColumnName = "old_total_score")] public decimal OldTotalScore { get; set; }
    [SugarColumn(ColumnName = "new_usual_score")] public decimal NewUsualScore { get; set; }
    [SugarColumn(ColumnName = "new_midterm_score")] public decimal NewMidtermScore { get; set; }
    [SugarColumn(ColumnName = "new_final_score")] public decimal NewFinalScore { get; set; }
    [SugarColumn(ColumnName = "new_total_score")] public decimal NewTotalScore { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "changed_by_teacher_id")] public Guid ChangedByTeacherId { get; set; }
    [SugarColumn(ColumnName = "changed_at")] public DateTime ChangedAt { get; set; }
}

[SugarTable("school_attendance_change_log")]
public class SchoolAttendanceChangeLog
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "session_id")] public Guid SessionId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "action")] public string Action { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "old_status")] public string OldStatus { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "new_status")] public string NewStatus { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "old_remark", IsNullable = true)] public string? OldRemark { get; set; }
    [SugarColumn(ColumnName = "new_remark", IsNullable = true)] public string? NewRemark { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "changed_by_teacher_id")] public Guid ChangedByTeacherId { get; set; }
    [SugarColumn(ColumnName = "changed_at")] public DateTime ChangedAt { get; set; }
}
