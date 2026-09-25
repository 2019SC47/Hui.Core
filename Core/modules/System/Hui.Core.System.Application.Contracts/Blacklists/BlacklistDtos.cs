using Hui.Core.Paging;

namespace Hui.Core.System.Blacklists;

public static class BlacklistTypes
{
    public const string User = "user";
    public const string Ip = "ip";
    public const string Device = "device";
}

public sealed class BlacklistQuery : PageRequest
{
    public string? Type { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class BlacklistDto
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty;
    public Guid? UserId { get; set; }
    public string? Value { get; set; }
    public string? Reason { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public bool Enabled { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class SaveBlacklistInput
{
    public Guid? Id { get; set; }
    public string Type { get; set; } = BlacklistTypes.User;
    public Guid? UserId { get; set; }
    public string? Value { get; set; }
    public string? Reason { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public bool Enabled { get; set; } = true;
}
