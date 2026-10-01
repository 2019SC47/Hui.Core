using System.ComponentModel.DataAnnotations;

namespace Hui.Core.System.Auth;

public sealed class InternalPrepareLoginInput
{
    [Required]
    public string Account { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}

public sealed class InternalLoginOrgDto
{
    public Guid EmployeeId { get; set; }
    public Guid OrgId { get; set; }
    public string OrgName { get; set; } = string.Empty;
    public Guid TopDeptId { get; set; }
    public string TopDeptName { get; set; } = string.Empty;
    public Guid DeptId { get; set; }
    public string DeptName { get; set; } = string.Empty;
}

public sealed class InternalPrepareLoginResult
{
    public string LoginTicket { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public List<InternalLoginOrgDto> Organizations { get; set; } = [];
}

public sealed class InternalLoginInput
{
    [Required]
    public string LoginTicket { get; set; } = string.Empty;

    public Guid OrgId { get; set; }
}

public sealed class InternalSwitchOrgInput
{
    public Guid OrgId { get; set; }
}
