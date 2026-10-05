using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

[ExposeServices(typeof(IWorkItemProjectionWriter))]
public sealed class WorkItemProjectionWriter(ISqlSugarClient db) : IWorkItemProjectionWriter, ITransientDependency
{
    public Task UpsertAsync(WorkItemProjectionInput input) => UpsertManyAsync([input]);

    public async Task UpsertManyAsync(IReadOnlyCollection<WorkItemProjectionInput> inputs)
    {
        if (inputs.Count == 0) return;
        var sources = inputs.Select(x => x.Source).Distinct(StringComparer.Ordinal).ToList();
        if (sources.Count != 1) throw new InvalidOperationException("批量 WorkItem 投影必须来自同一个 source。");

        var source = sources[0];
        var sourceItemIds = inputs.Select(x => x.SourceItemId).Distinct().ToList();
        var existingRows = await db.Queryable<WorkItemIndex>()
            .Where(x => x.Source == source && sourceItemIds.Contains(x.SourceItemId))
            .ToListAsync();
        var existingMap = existingRows.ToDictionary(x => x.SourceItemId, StringComparer.Ordinal);
        var now = DateTime.UtcNow;
        var accepted = inputs
            .Where(input => !existingMap.TryGetValue(input.SourceItemId, out var existing) ||
                ((!input.ObservedAt.HasValue || existing.UpdatedAt <= input.ObservedAt.Value) &&
                 (existing.SourceRevision is not int currentRevision ||
                  input.SourceRevision is not int sourceRevision ||
                  sourceRevision >= currentRevision)))
            .ToList();
        var closable = accepted.Where(x => x.Assignments.Count == 0).Select(x => x.SourceItemId).ToList();
        await CloseManyAsync(source, closable, now);

        var activeInputs = accepted.Where(x => x.Assignments.Count != 0).ToList();
        if (activeInputs.Count == 0) return;

        var newRows = new List<WorkItemIndex>();
        var preserveClaimRows = new List<WorkItemIndex>();
        var resetClaimRows = new List<WorkItemIndex>();
        var workItemIds = new Dictionary<string, Guid>(StringComparer.Ordinal);
        foreach (var input in activeInputs)
        {
            existingMap.TryGetValue(input.SourceItemId, out var existing);
            var row = ToEntity(input, now, existing?.Id ?? IdGenerator.New());
            var remainsClaimable = input.Assignments.Any(x => x.HandleMode == WorkItemHandleModes.Claimable);
            workItemIds[input.SourceItemId] = row.Id;
            if (existing == null) newRows.Add(row);
            else if (existing.Status == WorkItemStatuses.Open && remainsClaimable) preserveClaimRows.Add(row);
            else resetClaimRows.Add(row);
        }

        if (newRows.Count > 0) await db.Insertable(newRows).ExecuteCommandAsync();
        if (preserveClaimRows.Count > 0)
            await db.Updateable(preserveClaimRows)
                .UpdateColumns(x => new
                {
                    x.OrgId,
                    x.BusinessSystemCode,
                    x.RequiredPermissionCode,
                    x.BizType,
                    x.BizId,
                    x.ContextType,
                    x.ContextId,
                    x.ContextCode,
                    x.ContextName,
                    x.Kind,
                    x.Title,
                    x.Summary,
                    x.ActionLabel,
                    x.Actions,
                    x.Priority,
                    x.PriorityWeight,
                    x.Status,
                    x.SourceRevision,
                    x.Metadata,
                    x.DueAt,
                    x.CreatedAt,
                    x.UpdatedAt,
                    x.ClosedAt
                })
                .ExecuteCommandAsync();
        if (resetClaimRows.Count > 0)
            await db.Updateable(resetClaimRows)
                .UpdateColumns(x => new
                {
                    x.OrgId,
                    x.BusinessSystemCode,
                    x.RequiredPermissionCode,
                    x.BizType,
                    x.BizId,
                    x.ContextType,
                    x.ContextId,
                    x.ContextCode,
                    x.ContextName,
                    x.Kind,
                    x.Title,
                    x.Summary,
                    x.ActionLabel,
                    x.Actions,
                    x.Priority,
                    x.PriorityWeight,
                    x.Status,
                    x.ClaimedBy,
                    x.ClaimedAt,
                    x.SourceRevision,
                    x.Metadata,
                    x.DueAt,
                    x.CreatedAt,
                    x.UpdatedAt,
                    x.ClosedAt
                })
                .ExecuteCommandAsync();

        var affectedWorkItemIds = workItemIds.Values.ToList();
        await db.Deleteable<WorkItemAssignment>()
            .Where(x => affectedWorkItemIds.Contains(x.WorkItemId))
            .ExecuteCommandAsync();
        var assignments = activeInputs.SelectMany(input => input.Assignments
            .GroupBy(x => new { x.AssigneeType, x.AssigneeId, x.AssigneeCode, x.OrgId, x.HandleMode })
            .Select(group => group.First())
            .Select(assignment => new WorkItemAssignment
            {
                Id = IdGenerator.New(),
                WorkItemId = workItemIds[input.SourceItemId],
                AssigneeType = assignment.AssigneeType,
                AssigneeId = assignment.AssigneeId,
                AssigneeCode = assignment.AssigneeCode,
                OrgId = assignment.OrgId ?? input.OrgId,
                HandleMode = assignment.HandleMode,
                Metadata = assignment.Metadata.Count == 0 ? null : JsonSerializer.Serialize(assignment.Metadata),
                CreatedAt = now
            })).ToList();
        if (assignments.Count > 0) await db.Insertable(assignments).ExecuteCommandAsync();
    }

    private static WorkItemIndex ToEntity(WorkItemProjectionInput input, DateTime now, Guid id)
    {
        var priority = NormalizePriority(input.Priority);
        return new WorkItemIndex
        {
            Id = id,
            Source = input.Source,
            SourceItemId = input.SourceItemId,
            OrgId = input.OrgId,
            BusinessSystemCode = input.BusinessSystemCode,
            RequiredPermissionCode = input.RequiredPermissionCode,
            BizType = input.BizType,
            BizId = input.BizId,
            ContextType = input.ContextType,
            ContextId = input.ContextId,
            ContextCode = input.ContextCode,
            ContextName = input.ContextName,
            Kind = input.Kind,
            Title = input.Title,
            Summary = input.Summary,
            ActionLabel = input.ActionLabel,
            Actions = input.Actions.Count == 0 ? null : JsonSerializer.Serialize(input.Actions),
            Priority = priority,
            PriorityWeight = PriorityWeight(priority),
            Status = WorkItemStatuses.Open,
            SourceRevision = input.SourceRevision,
            Metadata = input.Metadata.Count == 0 ? null : JsonSerializer.Serialize(input.Metadata),
            DueAt = input.DueAt,
            CreatedAt = input.CreatedAt,
            UpdatedAt = now,
            ClosedAt = null
        };
    }

    public Task CloseAsync(string source, string sourceItemId, DateTime? closedAt = null)
    {
        var now = closedAt ?? DateTime.UtcNow;
        return db.Updateable<WorkItemIndex>()
            .SetColumns(x => new WorkItemIndex
            {
                Status = WorkItemStatuses.Closed,
                UpdatedAt = now,
                ClosedAt = now
            })
            .Where(x => x.Source == source && x.SourceItemId == sourceItemId && x.Status == WorkItemStatuses.Open)
            .ExecuteCommandAsync();
    }

    public Task CloseManyAsync(string source, IReadOnlyCollection<string> sourceItemIds, DateTime? closedAt = null)
    {
        if (sourceItemIds.Count == 0) return Task.CompletedTask;
        var now = closedAt ?? DateTime.UtcNow;
        return db.Updateable<WorkItemIndex>()
            .SetColumns(x => new WorkItemIndex
            {
                Status = WorkItemStatuses.Closed,
                UpdatedAt = now,
                ClosedAt = now
            })
            .Where(x => x.Source == source && sourceItemIds.Contains(x.SourceItemId) && x.Status == WorkItemStatuses.Open)
            .ExecuteCommandAsync();
    }

    private static string NormalizePriority(string priority) => priority.Trim().ToLowerInvariant() switch
    {
        "urgent" or "critical" => "urgent",
        "high" => "high",
        "low" => "low",
        _ => "normal"
    };

    private static int PriorityWeight(string priority) => priority switch
    {
        "urgent" => 0,
        "high" => 1,
        "low" => 3,
        _ => 2
    };
}
