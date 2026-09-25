namespace Hui.Core.Job;

public abstract class ScheduledJobBase
{
    public abstract Task ExecuteAsync(ScheduledJobContext context, CancellationToken cancellationToken);
}

public sealed class ScheduledJobContext
{
    public Guid JobId { get; init; }
    public string Code { get; init; } = string.Empty;
    public string? Args { get; init; }
    public DateTime FireTimeUtc { get; init; }
}
