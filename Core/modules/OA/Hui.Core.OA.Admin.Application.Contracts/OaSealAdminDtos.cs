using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA.Admin;

public sealed class OaSealAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class SaveOaSealInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(40)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    public Guid KeeperEmployeeId { get; set; }
    public bool Enabled { get; set; } = true;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaSealAdminDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid KeeperEmployeeId { get; set; }
    public string KeeperName { get; set; } = string.Empty;
    public bool Enabled { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class OaSealRequestAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public short? Status { get; set; }
    public string? ExecutionStatus { get; set; }
    public Guid? SealId { get; set; }
}

public sealed class ExecuteOaSealRequestInput
{
    public Guid CommandId { get; set; }
    [Range(1, 1000)] public int Copies { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaSealRequestAdminDto : OaSealRequestDto
{
    public string? UsedByName { get; set; }
    public Guid ApplicantUserId { get; set; }
    public Guid EmployeeId { get; set; }
    public string ApplicantName { get; set; } = string.Empty;
    public Guid DepartmentId { get; set; }
}
