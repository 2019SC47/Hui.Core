using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School.Admin;

public sealed class SchoolAcademicChangeQuery : PageRequest
{
    public Guid SchoolId { get; set; }
    public Guid? StudentId { get; set; }
    public string? Status { get; set; }
}

public sealed class CreateSchoolAcademicChangeInput
{
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    [Required, StringLength(20)] public string ChangeType { get; set; } = string.Empty;
    public Guid? NewClassId { get; set; }
    [Required, StringLength(1000)] public string Reason { get; set; } = string.Empty;
}

public sealed class ReviewSchoolAcademicChangeInput
{
    public Guid SchoolId { get; set; }
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [Required, StringLength(20)] public string Decision { get; set; } = string.Empty;
    [StringLength(1000)] public string? Comment { get; set; }
}

public sealed class CancelSchoolAcademicChangeInput
{
    public Guid SchoolId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class SchoolAcademicChangeDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid StudentId { get; set; }
    public string? StudentNo { get; set; }
    public string? StudentName { get; set; }
    public string? OldClassName { get; set; }
    public string? NewClassName { get; set; }
    public string ChangeType { get; set; } = string.Empty;
    public string OldStatus { get; set; } = string.Empty;
    public string NewStatus { get; set; } = string.Empty;
    public Guid OldClassId { get; set; }
    public Guid? NewClassId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedName { get; set; }
    public DateTime CreatedAt { get; set; }
    public Guid? ReviewedBy { get; set; }
    public string? ReviewedName { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? ReviewComment { get; set; }
}
