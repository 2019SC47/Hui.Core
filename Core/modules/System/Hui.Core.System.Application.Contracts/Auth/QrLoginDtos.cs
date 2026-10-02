using System.ComponentModel.DataAnnotations;

namespace Hui.Core.System.Auth;

public sealed class QrTokenInput
{
    [Required]
    public string Token { get; set; } = string.Empty;
}

public sealed class QrCreateDto
{
    public string Token { get; set; } = string.Empty;

    public string QrContent { get; set; } = string.Empty;

    public string QrImageSvg { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }

    public int PollIntervalSeconds { get; set; }
}

public sealed class QrStateDto
{
    public string State { get; set; } = "pending";

    public DateTime ExpiresAt { get; set; }

    public Guid? UserId { get; set; }

    public string? Nickname { get; set; }

    public string? Avatar { get; set; }
}
