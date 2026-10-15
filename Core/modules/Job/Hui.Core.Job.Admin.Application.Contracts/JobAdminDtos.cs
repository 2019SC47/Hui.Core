using Hui.Core.Paging;

namespace Hui.Core.Job.Admin;

public sealed class JobQuery : PageRequest
{
    public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class JobDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string JobClass { get; set; } = string.Empty;
    public string Cron { get; set; } = string.Empty;
    public string? Args { get; set; }
    public bool Enabled { get; set; }
    public DateTime? LastRunAt { get; set; }
    public DateTime? NextRunAt { get; set; }
    public string SyncStatus { get; set; } = string.Empty;
    public string? SyncError { get; set; }
    public DateTime? SyncedAt { get; set; }
}

public sealed class SaveJobInput
{
    public Guid? Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string JobClass { get; set; } = string.Empty;
    public string Cron { get; set; } = string.Empty;
    public string? Args { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class JobLogQuery : PageRequest
{
    public Guid? JobId { get; set; }
    public bool? Success { get; set; }
}

public sealed class JobLogDto
{
    public Guid Id { get; set; }
    public Guid JobId { get; set; }
    public string FireId { get; set; } = string.Empty;
    public DateTime StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public long? DurationMs { get; set; }
    public bool Success { get; set; }
    public string? Message { get; set; }
}
