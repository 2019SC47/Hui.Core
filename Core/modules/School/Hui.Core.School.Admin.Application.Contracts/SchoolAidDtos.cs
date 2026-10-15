using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School.Admin;

public sealed class SchoolAidProgramQuery : PageRequest
{
    public Guid SchoolId { get; set; }
    public Guid? TermId { get; set; }
    [StringLength(20)] public string? Status { get; set; }
}

public sealed class SchoolAidProgramOptionsQuery : PageRequest
{
    public Guid SchoolId { get; set; }
    public Guid? TermId { get; set; }
    public Guid? Id { get; set; }
    [StringLength(150)] public string? Keyword { get; set; }
    [StringLength(20)] public string? Status { get; set; }
}

public sealed class SchoolAidApplicationQuery : PageRequest
{
    public Guid SchoolId { get; set; }
    public Guid? ProgramId { get; set; }
    public Guid? StudentId { get; set; }
    [StringLength(20)] public string? Status { get; set; }
}

public sealed class SaveSchoolAidProgramInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [Required, StringLength(50)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Required, StringLength(2000)] public string Description { get; set; } = string.Empty;
    [Range(1, int.MaxValue)] public int Quota { get; set; }
    public decimal TotalBudget { get; set; }
    public decimal AmountPerPerson { get; set; }
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset EndsAt { get; set; }
}

public sealed class SchoolAidCommandInput
{
    public Guid SchoolId { get; set; }
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [StringLength(1000)] public string? Reason { get; set; }
}

public sealed class ReviewSchoolAidInput
{
    public Guid SchoolId { get; set; }
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [Required, StringLength(20)] public string Decision { get; set; } = string.Empty;
    [StringLength(1000)] public string? Reason { get; set; }
}

public sealed class SchoolAidProgramDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid TermId { get; set; }
    public string TermName { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int Quota { get; set; }
    public int AwardedCount { get; set; }
    public decimal TotalBudget { get; set; }
    public decimal AwardedAmount { get; set; }
    public decimal AmountPerPerson { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
}

public sealed class SchoolAidApplicationDto
{
    public Guid Id { get; set; }
    public Guid ProgramId { get; set; }
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string ProgramName { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public decimal AwardedAmount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
}

public sealed class SchoolAidActionDto
{
    public string ActionType { get; set; } = string.Empty;
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public int Revision { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal AwardedAmount { get; set; }
    public string? Reason { get; set; }
    public Guid OperatorId { get; set; }
    public string? OperatorName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed record SchoolAidCommandResult(Guid Id, int Revision, string Status, decimal AwardedAmount, bool Replayed);
