using Hui.Core.Game.Steam;
using Hui.Core.Job;

namespace Hui.Core.Game;

public sealed class SteamGameSyncJob(SteamCatalogSyncService syncService) : ScheduledJobBase
{
    public override Task ExecuteAsync(ScheduledJobContext context, CancellationToken cancellationToken) =>
        syncService.SyncAsync(cancellationToken);
}
