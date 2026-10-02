using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School;

public sealed class SchoolStudentAffairsQuery : PageRequest
{
    public Guid? SchoolId { get; set; }
    [StringLength(20)] public string? Status { get; set; }
    [StringLength(20)] public string? RecordType { get; set; }
}

public sealed class SchoolStudentAcademicChangeQuery : PageRequest
{
    public Guid? SchoolId { get; set; }
    [StringLength(20)] public string? Status { get; set; }
}

public sealed class SchoolStudentAwardDisciplineDto
{
    public Guid Id { get; set; }
    public string RecordType { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateOnly EffectiveDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
}

public sealed class SchoolStudentAwardActionDto
{
    public string ActionType { get; set; } = string.Empty;
    public int Revision { get; set; }
    public string? Reason { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class SchoolStudentAcademicChangeDto
{
    public Guid Id { get; set; }
    public string ChangeType { get; set; } = string.Empty;
    public string OldStatus { get; set; } = string.Empty;
    public string NewStatus { get; set; } = string.Empty;
    public Guid OldClassId { get; set; }
    public Guid? NewClassId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? ReviewComment { get; set; }
}
