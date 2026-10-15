using Hui.Core.Paging;
using System.ComponentModel.DataAnnotations;
using Hui.Core.DataExport;
using System.Text.Json.Serialization;

namespace Hui.Core.System.Users;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed class UserListInput : PageRequest
{
    [StringLength(200)]
    public string? Keyword { get; set; }
    [Range(0, 2)]
    public short? State { get; set; }
    [RegularExpression("^(account|loginName|name|state|lastLoginAt)$")]
    public string? SortBy { get; set; }
    public bool SortDescending { get; set; }
}

[ExportModel]
public class UserDto
{
    [ExportIgnore]
    public Guid Id { get; set; }
    public string Account { get; set; } = string.Empty;
    public string LoginName { get; set; } = string.Empty;
    public short State { get; set; }
    public string? Name { get; set; }
    [ExportIgnore]
    public string? Nickname { get; set; }
    [ExportIgnore]
    public string? Avatar { get; set; }
    public DateTime? LastLoginAt { get; set; }
    public string? Remark { get; set; }
    [ExportColumn("role")]
    public List<string> RoleNames { get; set; } = [];
    [ExportColumn("org")]
    public List<string> OrgNames { get; set; } = [];
}

public sealed class ResetUserPasswordInput
{
    public string NewPassword { get; set; } = string.Empty;
}

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed class BatchUserInput
{
    [Required, MinLength(1), MaxLength(500)]
    public List<Guid> Ids { get; set; } = [];
}

public sealed record BatchUserResult(int RequestedCount, int SuccessCount, int UnchangedCount,
    int MissingCount, IReadOnlyList<Guid> MissingIds);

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

