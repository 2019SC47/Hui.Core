using SqlSugar;

namespace Hui.Core.School.Entities;

[SugarTable("school_award_discipline")]
public class SchoolAwardDiscipline
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "record_type")] public string RecordType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "effective_date", ColumnDataType = "date", SqlParameterDbType = typeof(SchoolDateOnlyConverter))] public DateOnly EffectiveDate { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_by", IsNullable = true)] public Guid? UpdatedBy { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
    [SugarColumn(ColumnName = "revoked_at", IsNullable = true)] public DateTime? RevokedAt { get; set; }
}

[SugarTable("school_award_discipline_action")]
public class SchoolAwardDisciplineAction
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "record_id")] public Guid RecordId { get; set; }
    [SugarColumn(ColumnName = "action_type")] public string ActionType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "command_id", IsNullable = true)] public Guid? CommandId { get; set; }
    [SugarColumn(ColumnName = "expected_revision")] public int ExpectedRevision { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "reason", IsNullable = true)] public string? Reason { get; set; }
    [SugarColumn(ColumnName = "snapshot")] public string Snapshot { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "operator_id")] public Guid OperatorId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
