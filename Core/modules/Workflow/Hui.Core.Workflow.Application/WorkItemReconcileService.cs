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
        var staleIds = staleRows.Select(x => x.Id).ToList();
        if (staleIds.Count > 0)
        {
            await db.Updateable<WorkItemIndex>()
                .SetColumns(x => new WorkItemIndex
                {
                    Status = WorkItemStatuses.Closed,
                    UpdatedAt = context.OccurredAt,
                    ClosedAt = context.OccurredAt
                })
                .Where(x => staleIds.Contains(x.Id) && x.Status == WorkItemStatuses.Open && x.UpdatedAt <= context.OccurredAt)
                .ExecuteCommandAsync(cancellationToken);
        }

        var closedCounts = staleRows.GroupBy(x => x.Source).ToDictionary(x => x.Key, x => x.Count(), StringComparer.Ordinal);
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
