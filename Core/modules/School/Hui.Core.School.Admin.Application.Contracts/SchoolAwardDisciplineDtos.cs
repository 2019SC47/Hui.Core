using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School.Admin;

public sealed class SchoolAwardDisciplineQuery : PageRequest
{
    public Guid SchoolId { get; set; }
    public Guid? StudentId { get; set; }
    [StringLength(20)] public string? RecordType { get; set; }
    [StringLength(20)] public string? Status { get; set; }
    [StringLength(200)] public string? Keyword { get; set; }
}

public class SchoolAwardDisciplineDraftInput
{
    public Guid SchoolId { get; set; }
    [Required, StringLength(50)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    [Required, StringLength(1000)] public string Reason { get; set; } = string.Empty;
    public DateOnly EffectiveDate { get; set; }
}

public sealed class CreateSchoolAwardDisciplineInput : SchoolAwardDisciplineDraftInput
{
    public Guid StudentId { get; set; }
    [Required, StringLength(20)] public string RecordType { get; set; } = string.Empty;
}

public sealed class UpdateSchoolAwardDisciplineInput : SchoolAwardDisciplineDraftInput
{
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class SchoolAwardDisciplineCommandInput
{
    public Guid SchoolId { get; set; }
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [StringLength(1000)] public string? Reason { get; set; }
}

public sealed class SchoolAwardDisciplineDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string RecordType { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateOnly EffectiveDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
}

public sealed class SchoolAwardDisciplineActionDto
{
    public Guid Id { get; set; }
    public string ActionType { get; set; } = string.Empty;
    public Guid? CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public int Revision { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public string Snapshot { get; set; } = string.Empty;
    public Guid OperatorId { get; set; }
    public string? OperatorName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed record SchoolAwardDisciplineCommandResult(Guid Id, int Revision, string Status, bool Replayed);
