using Hui.Core.Job;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

public sealed class WorkItemReconcileService(
    IEnumerable<IWorkItemReconcileProvider> providers,
    ISqlSugarClient db) : ITransientDependency
{
    public async Task<WorkItemReconcileResult[]> ReconcileAsync(
        bool full,
        DateTime? changedSince = null,
        CancellationToken cancellationToken = default)
    {
        var context = new WorkItemReconcileContext
        {
            Full = full,
            ChangedSince = changedSince,
            OccurredAt = DateTime.UtcNow
        };
        var results = new List<WorkItemReconcileResult>();
        foreach (var provider in providers)
            results.Add(await provider.ReconcileAsync(context, cancellationToken));
        var sources = results.Select(x => x.Source).Distinct().ToList();
        if (sources.Count == 0) return [];

        var openRows = await db.Queryable<WorkItemIndex>()
            .Where(x => sources.Contains(x.Source) && x.Status == WorkItemStatuses.Open && x.UpdatedAt <= context.OccurredAt)
            .Select(x => new { x.Id, x.Source, x.SourceItemId })
            .ToListAsync(cancellationToken);
        var activeMap = results.ToDictionary(
            x => x.Source,
            x => x.ActiveSourceItemIds.ToHashSet(StringComparer.Ordinal),
            StringComparer.Ordinal);
        var staleRows = openRows
            .Where(row => !activeMap.TryGetValue(row.Source, out var activeIds) || !activeIds.Contains(row.SourceItemId))
            .ToList();
        var closedCounts = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var sourceRows in staleRows.GroupBy(x => x.Source))
        {
            var closedCount = 0;
            foreach (var staleIds in sourceRows.Select(x => x.Id).Chunk(3000))
                closedCount += await db.Updateable<WorkItemIndex>()
                    .SetColumns(x => new WorkItemIndex
                    {
                        Status = WorkItemStatuses.Closed,
                        UpdatedAt = context.OccurredAt,
                        ClosedAt = context.OccurredAt
                    })
                    .Where(x => staleIds.Contains(x.Id) && x.Status == WorkItemStatuses.Open && x.UpdatedAt <= context.OccurredAt)
                    .ExecuteCommandAsync(cancellationToken);
            closedCounts[sourceRows.Key] = closedCount;
        }

        foreach (var result in results)
            result.ClosedCount = closedCounts.GetValueOrDefault(result.Source);
        return results.ToArray();
    }
}

public sealed class WorkItemReconcileJob(WorkItemReconcileService service) : ScheduledJobBase
{
    public override Task ExecuteAsync(ScheduledJobContext context, CancellationToken cancellationToken) =>
        service.ReconcileAsync(full: true, cancellationToken: cancellationToken);
}
