using Hui.Core.Paging;

namespace Hui.Core.System.Employees;

public sealed class EmployeeQuery : PageRequest
{
    public Guid? OrgId { get; set; }
    public Guid? DeptId { get; set; }
    public string? Keyword { get; set; }
    public short? State { get; set; }
}

public sealed class EmployeeDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? Account { get; set; }
    public Guid OrgId { get; set; }
    public string? OrgName { get; set; }
    public Guid TopDeptId { get; set; }
    public string? TopDeptName { get; set; }
    public Guid DeptId { get; set; }
    public string? DeptName { get; set; }
    public string EmployeeNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? JobTitle { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public short State { get; set; }
    public DateTime? JoinedAt { get; set; }
    public DateTime? LeftAt { get; set; }
}

public sealed class SaveEmployeeInput
{
    public Guid? Id { get; set; }
    public Guid UserId { get; set; }
    public Guid OrgId { get; set; }
    public Guid DeptId { get; set; }
    public string EmployeeNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? JobTitle { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public short State { get; set; } = 1;
    public DateTime? JoinedAt { get; set; }
    public DateTime? LeftAt { get; set; }
}
