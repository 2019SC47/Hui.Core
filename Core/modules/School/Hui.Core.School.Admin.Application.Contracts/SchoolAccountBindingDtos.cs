using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.School.Admin;

public sealed class SchoolAccountBindingQuery : PageRequest
{
    public Guid? SchoolId { get; set; }
    public Guid? UserId { get; set; }
    public string? SubjectType { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class SchoolAccountBindingDto
{
    public Guid Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid UserId { get; set; }
    public string SubjectType { get; set; } = string.Empty;
    public Guid SubjectId { get; set; }
    public string SubjectCode { get; set; } = string.Empty;
    public string SubjectName { get; set; } = string.Empty;
    public bool Enabled { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveSchoolAccountBindingInput
{
    public Guid? Id { get; set; }
    public Guid SchoolId { get; set; }
    public Guid UserId { get; set; }
    [Required, StringLength(16)] public string SubjectType { get; set; } = string.Empty;
    public Guid SubjectId { get; set; }
    public bool Enabled { get; set; } = true;
}

