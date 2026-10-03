using System.ComponentModel.DataAnnotations;

namespace Hui.Core.System.Auth;

public sealed class LoginInput
{
    [Required]
    public string Account { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}

public sealed class RegisterInput
{
    [Required]
    public string LoginName { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;

    [StringLength(100)]
    public string? Nickname { get; set; }
}

public sealed class RefreshTokenInput
{
    [Required]
    public string RefreshToken { get; set; } = string.Empty;
}

public sealed class ChangePasswordInput
{
    [Required]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required]
    [StringLength(128, MinimumLength = 6)]
    public string NewPassword { get; set; } = string.Empty;
}

public sealed class DeactivateAccountInput
{
    [Required]
    public string CurrentPassword { get; set; } = string.Empty;
}


public sealed class AuthMeDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Avatar { get; set; }
    public string Platform { get; set; } = "public";
    public Guid? EmployeeId { get; set; }
    public Guid? OrgId { get; set; }
    public Guid? TopDeptId { get; set; }
    public Guid? DeptId { get; set; }
}

public sealed class TokenDto
{
    public Guid UserId { get; set; }

    public string Platform { get; set; } = "public";

    public Guid? EmployeeId { get; set; }

    public Guid? OrgId { get; set; }

    public Guid? TopDeptId { get; set; }

    public Guid? DeptId { get; set; }

    public string TokenType { get; set; } = "Bearer";

    public string AccessToken { get; set; } = string.Empty;

    public int ExpiresIn { get; set; }

    public string RefreshToken { get; set; } = string.Empty;

    public DateTime RefreshTokenExpiresAt { get; set; }
}

