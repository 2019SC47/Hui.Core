using SqlSugar;

namespace Hui.Core.School.Entities;

[SugarTable("school_training_plan")]
public class SchoolTrainingPlan
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "major_id")] public Guid MajorId { get; set; }
    [SugarColumn(ColumnName = "grade_id")] public Guid GradeId { get; set; }
    [SugarColumn(ColumnName = "version_no")] public int VersionNo { get; set; }
    [SugarColumn(ColumnName = "required_credits")] public decimal RequiredCredits { get; set; }
    [SugarColumn(ColumnName = "pass_score")] public decimal PassScore { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "publish_command_id", IsNullable = true)] public Guid? PublishCommandId { get; set; }
    [SugarColumn(ColumnName = "published_by", IsNullable = true)] public Guid? PublishedBy { get; set; }
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_training_plan_item")]
public class SchoolTrainingPlanItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "plan_id")] public Guid PlanId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "course_id")] public Guid CourseId { get; set; }
    [SugarColumn(ColumnName = "required")] public bool Required { get; set; } = true;
    [SugarColumn(ColumnName = "min_credits")] public decimal MinCredits { get; set; }
}

[SugarTable("school_graduation_check")]
public class SchoolGraduationCheck
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "training_plan_id")] public Guid TrainingPlanId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "input_snapshot", ColumnDataType = "jsonb")] public string InputSnapshot { get; set; } = "{}";
    [SugarColumn(ColumnName = "rule_version")] public string RuleVersion { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "result")] public string Result { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "issues", ColumnDataType = "jsonb")] public string Issues { get; set; } = "[]";
    [SugarColumn(ColumnName = "checked_by")] public Guid CheckedBy { get; set; }
    [SugarColumn(ColumnName = "checked_at")] public DateTime CheckedAt { get; set; }
}
