using Hui.Core.Job;

namespace Hui.Core.Storage.Files;

public sealed class StorageOrphanCleanupJob(StorageService storageService) : ScheduledJobBase
{
    public override Task ExecuteAsync(ScheduledJobContext context, CancellationToken cancellationToken) =>
        storageService.CleanupOrphansAsync(TimeSpan.FromHours(24), 200, cancellationToken);
}
