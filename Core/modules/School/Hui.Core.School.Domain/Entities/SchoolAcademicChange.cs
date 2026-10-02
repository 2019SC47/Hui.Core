using SqlSugar;

namespace Hui.Core.School.Entities;

[SugarTable("school_academic_change")]
public class SchoolAcademicChange
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "change_type")] public string ChangeType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "old_status")] public string OldStatus { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "new_status")] public string NewStatus { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "old_class_id")] public Guid OldClassId { get; set; }
    [SugarColumn(ColumnName = "new_class_id", IsNullable = true)] public Guid? NewClassId { get; set; }
    [SugarColumn(ColumnName = "student_revision")] public int StudentRevision { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "PENDING";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "review_command_id", IsNullable = true)] public Guid? ReviewCommandId { get; set; }
    [SugarColumn(ColumnName = "reviewed_by", IsNullable = true)] public Guid? ReviewedBy { get; set; }
    [SugarColumn(ColumnName = "reviewed_at", IsNullable = true)] public DateTime? ReviewedAt { get; set; }
    [SugarColumn(ColumnName = "review_comment", IsNullable = true)] public string? ReviewComment { get; set; }
}
