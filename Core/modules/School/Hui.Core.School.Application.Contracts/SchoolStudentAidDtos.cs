using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School;

public sealed class SchoolStudentAidQuery : PageRequest
{
    public Guid? SchoolId { get; set; }
    public Guid? ProgramId { get; set; }
    public Guid? TermId { get; set; }
}

public sealed class SubmitSchoolAidInput
{
    public Guid? SchoolId { get; set; }
    public Guid ProgramId { get; set; }
    [Required, StringLength(1000)] public string Reason { get; set; } = string.Empty;
}

public sealed class CancelSchoolStudentAidInput
{
    public Guid? SchoolId { get; set; }
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [StringLength(1000)] public string? Reason { get; set; }
}

public sealed class SchoolStudentAidProgramDto
{
    public Guid Id { get; set; }
    public Guid TermId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal AmountPerPerson { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class SchoolStudentAidApplicationDto
{
    public Guid Id { get; set; }
    public Guid ProgramId { get; set; }
    public string ProgramName { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public decimal AwardedAmount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
}

public sealed record SchoolStudentAidCancelResult(Guid Id, int Revision, string Status, bool Replayed);

public sealed class SchoolStudentAidActionDto
{
    public string ActionType { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public decimal AwardedAmount { get; set; }
    public string? Reason { get; set; }
    public DateTime CreatedAt { get; set; }
}
