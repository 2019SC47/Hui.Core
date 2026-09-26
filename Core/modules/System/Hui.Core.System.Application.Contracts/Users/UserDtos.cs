using Hui.Core.Paging;

namespace Hui.Core.System.Users;

public sealed class UserListInput : PageRequest
{
    public string? Keyword { get; set; }
    public short? State { get; set; }
}

public class UserDto
{
    public Guid Id { get; set; }
    public string Account { get; set; } = string.Empty;
    public string LoginName { get; set; } = string.Empty;
    public short State { get; set; }
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
    public DateTime? LastLoginAt { get; set; }
    public string? Remark { get; set; }
    public List<string> RoleNames { get; set; } = [];
    public List<string> OrgNames { get; set; } = [];
}

public sealed class ResetUserPasswordInput
{
    public string NewPassword { get; set; } = string.Empty;
}

public sealed class SaveUserInput
{
    public Guid? Id { get; set; }
    public string Account { get; set; } = string.Empty;
    public string LoginName { get; set; } = string.Empty;
    public string? Password { get; set; }
    public short State { get; set; } = 1;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? NameEn { get; set; }
    public string? Avatar { get; set; }
    public short? Gender { get; set; }
    public DateTime? Birthday { get; set; }
    public string? Bio { get; set; }
    public string? Language { get; set; }
    public string? Remark { get; set; }
    public List<Guid> RoleIds { get; set; } = [];
    public List<UserOrgInput> Orgs { get; set; } = [];
}

public sealed class UserOrgInput
{
    public Guid OrgId { get; set; }
    public bool IsPrimary { get; set; }
}

public sealed class UserDetailDto : UserDto
{
    public string? NameEn { get; set; }
    public short? Gender { get; set; }
    public DateTime? Birthday { get; set; }
    public string? Bio { get; set; }
    public string? Language { get; set; }
    public List<Guid> RoleIds { get; set; } = [];
    public List<UserOrgInput> Orgs { get; set; } = [];
}

