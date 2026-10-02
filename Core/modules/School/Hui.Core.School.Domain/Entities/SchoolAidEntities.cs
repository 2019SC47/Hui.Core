using SqlSugar;

namespace Hui.Core.School.Entities;

[SugarTable("school_aid_program")]
public class SchoolAidProgram
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "term_id")] public Guid TermId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "description")] public string Description { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "quota")] public int Quota { get; set; }
    [SugarColumn(ColumnName = "awarded_count")] public int AwardedCount { get; set; }
    [SugarColumn(ColumnName = "total_budget")] public decimal TotalBudget { get; set; }
    [SugarColumn(ColumnName = "awarded_amount")] public decimal AwardedAmount { get; set; }
    [SugarColumn(ColumnName = "amount_per_person")] public decimal AmountPerPerson { get; set; }
    [SugarColumn(ColumnName = "starts_at")] public DateTime StartsAt { get; set; }
    [SugarColumn(ColumnName = "ends_at")] public DateTime EndsAt { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("school_aid_application")]
public class SchoolAidApplication
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "program_id")] public Guid ProgramId { get; set; }
    [SugarColumn(ColumnName = "student_id")] public Guid StudentId { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "PENDING";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "awarded_amount")] public decimal AwardedAmount { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "reviewed_at", IsNullable = true)] public DateTime? ReviewedAt { get; set; }
}

[SugarTable("school_aid_program_action")]
public class SchoolAidProgramAction
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "program_id")] public Guid ProgramId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "action_type")] public string ActionType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "expected_revision")] public int ExpectedRevision { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "reason", IsNullable = true)] public string? Reason { get; set; }
    [SugarColumn(ColumnName = "operator_id")] public Guid OperatorId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("school_aid_application_action")]
public class SchoolAidApplicationAction
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "school_id")] public Guid SchoolId { get; set; }
    [SugarColumn(ColumnName = "application_id")] public Guid ApplicationId { get; set; }
    [SugarColumn(ColumnName = "command_id")] public Guid CommandId { get; set; }
    [SugarColumn(ColumnName = "action_type")] public string ActionType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "expected_revision")] public int ExpectedRevision { get; set; }
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "awarded_amount")] public decimal AwardedAmount { get; set; }
    [SugarColumn(ColumnName = "reason", IsNullable = true)] public string? Reason { get; set; }
    [SugarColumn(ColumnName = "operator_id")] public Guid OperatorId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}
