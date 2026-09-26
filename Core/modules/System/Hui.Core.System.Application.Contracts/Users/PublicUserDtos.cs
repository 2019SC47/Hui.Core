using System.ComponentModel.DataAnnotations;

namespace Hui.Core.System.Users;

public sealed class PublicUserDto
{
    public Guid Id { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
}

public sealed class PublicUserProfileDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
    public short? Gender { get; set; }
    public string? Bio { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ProfileDto
{
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string LoginName { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Nickname { get; set; }
    public string? Avatar { get; set; }
    public short? Gender { get; set; }
    public DateTime? Birthday { get; set; }
    public string? Bio { get; set; }
    public string? Language { get; set; }
}

public sealed class UpdateProfileInput
{
    [StringLength(100)]
    public string? Name { get; set; }

    [StringLength(100)]
    public string? Nickname { get; set; }

    [StringLength(500)]
    public string? Avatar { get; set; }

    [Range(UserGenders.Male, UserGenders.Female)]
    public short? Gender { get; set; }

    public DateTime? Birthday { get; set; }

    [StringLength(500)]
    public string? Bio { get; set; }

    [StringLength(20)]
    public string? Language { get; set; }
}
