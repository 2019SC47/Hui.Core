using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.System.OperationLogs;

public sealed class OperationLogQuery : PageRequest
{
    public Guid? UserId { get; set; }
    public Guid? OrgId { get; set; }
    public string? Method { get; set; }
    public bool? Success { get; set; }
    public string? Keyword { get; set; }
    public DateTime? StartAt { get; set; }
    public DateTime? EndAt { get; set; }
}

public sealed class OperationLogDto
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public string? UserAccount { get; set; }
    public string? UserName { get; set; }
    public Guid? EmployeeId { get; set; }
    public Guid? OrgId { get; set; }
    public string Method { get; set; } = string.Empty;
    public string Path { get; set; } = string.Empty;
    public int StatusCode { get; set; }
    public bool Success { get; set; }
    public long DurationMs { get; set; }
    public string? Ip { get; set; }
    public string? UserAgent { get; set; }
    public string? TraceId { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class WriteOperationLogInput
{
    public Guid? UserId { get; set; }
    public Guid? EmployeeId { get; set; }
    public Guid? OrgId { get; set; }
    public string Method { get; set; } = string.Empty;
    public string Path { get; set; } = string.Empty;
    public int StatusCode { get; set; }
    public bool Success { get; set; }
    public long DurationMs { get; set; }
    public string? Ip { get; set; }
    public string? UserAgent { get; set; }
    public string? TraceId { get; set; }
}
public sealed class OperationLogCursorQuery
{
    public Guid? UserId { get; set; }
    public Guid? OrgId { get; set; }
    public string? Method { get; set; }
    public bool? Success { get; set; }
    public string? Keyword { get; set; }
    public DateTime? StartAt { get; set; }
    public DateTime? EndAt { get; set; }
    [Range(1, 200)] public int Limit { get; set; } = 50;
    [StringLength(2048)] public string? Cursor { get; set; }
}

public sealed class OperationLogCursorResultDto
{
    public List<OperationLogDto> Items { get; set; } = [];
    public bool HasMore { get; set; }
    public string? NextCursor { get; set; }
}
