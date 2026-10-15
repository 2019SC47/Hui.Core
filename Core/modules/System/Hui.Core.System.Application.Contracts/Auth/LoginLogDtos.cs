using Hui.Core.Paging;
using System.ComponentModel.DataAnnotations;

namespace Hui.Core.System.Auth;

public sealed class LoginLogQuery : PageRequest
{
    [Range(1, 200)] public int Limit { get; set; } = 50;
    [StringLength(2048)] public string? Cursor { get; set; }
    public Guid? UserId { get; set; }
    public string? Account { get; set; }
    public string? Platform { get; set; }
    public bool? Success { get; set; }
    public DateTime? StartAt { get; set; }
    public DateTime? EndAt { get; set; }
}

public sealed class LoginLogCursorResultDto
{
    public List<LoginLogDto> Items { get; set; } = [];
    public bool HasMore { get; set; }
    public string? NextCursor { get; set; }
}

public sealed class LoginLogDto
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string Platform { get; set; } = string.Empty;
    public bool Success { get; set; }
    public string? FailureReason { get; set; }
    public string? Ip { get; set; }
    public string? UserAgent { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class WriteLoginLogInput
{
    public Guid? UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string Platform { get; set; } = string.Empty;
    public bool Success { get; set; }
    public string? FailureReason { get; set; }
    public string? Ip { get; set; }
    public string? UserAgent { get; set; }
}
