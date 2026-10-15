using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

[ExposeServices(typeof(IWorkItemProjectionWriter))]
public sealed class WorkItemProjectionWriter(ISqlSugarClient db, IUnitOfWork unitOfWork) : IWorkItemProjectionWriter, ITransientDependency
{
    private static readonly JsonSerializerOptions PayloadOptions = new() { PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower };
    private const string RecordColumns = "id uuid, source text, source_item_id text, org_id uuid, business_system_code text, required_permission_code text, biz_type text, biz_id text, context_type text, context_id text, context_code text, context_name text, kind text, title text, summary text, action_label text, actions text, priority text, priority_weight integer, status text, source_revision integer, metadata text, due_at timestamptz, created_at timestamptz, updated_at timestamptz, closed_at timestamptz, observed_at timestamptz, claimable boolean";
    private const string StoredColumns = "id, source, source_item_id, org_id, business_system_code, required_permission_code, biz_type, biz_id, context_type, context_id, context_code, context_name, kind, title, summary, action_label, actions, priority, priority_weight, status, source_revision, metadata, due_at, created_at, updated_at, closed_at";
    private static readonly string UpsertSql = $"""
        with incoming as (select * from jsonb_to_recordset(cast(@payload as jsonb)) as input({RecordColumns}))
        insert into sys_work_item as stored ({StoredColumns})
        select id, source, source_item_id, org_id, business_system_code, required_permission_code, biz_type, biz_id,
               context_type, context_id, context_code, context_name, kind, title, summary, action_label, cast(actions as jsonb),
               priority, priority_weight, status, source_revision, cast(metadata as jsonb), due_at, created_at, updated_at, closed_at
        from incoming order by source_item_id
        on conflict (source, source_item_id) do update set
            org_id = excluded.org_id, business_system_code = excluded.business_system_code,
            required_permission_code = excluded.required_permission_code, biz_type = excluded.biz_type, biz_id = excluded.biz_id,
            context_type = excluded.context_type, context_id = excluded.context_id, context_code = excluded.context_code,
            context_name = excluded.context_name, kind = excluded.kind, title = excluded.title, summary = excluded.summary,
            action_label = excluded.action_label, actions = excluded.actions, priority = excluded.priority,
            priority_weight = excluded.priority_weight, status = excluded.status, source_revision = excluded.source_revision,
            metadata = excluded.metadata, due_at = excluded.due_at, created_at = excluded.created_at,
            updated_at = excluded.updated_at, closed_at = null,
            claimed_by = case when stored.status = 'open' and
                (select input.claimable from incoming input where input.source_item_id = excluded.source_item_id)
                then stored.claimed_by else null end,
            claimed_at = case when stored.status = 'open' and
                (select input.claimable from incoming input where input.source_item_id = excluded.source_item_id)
                then stored.claimed_at else null end
        where (stored.source_revision is null or excluded.source_revision is null or excluded.source_revision >= stored.source_revision)
          and (select input.observed_at is null or stored.updated_at <= input.observed_at
               from incoming input where input.source_item_id = excluded.source_item_id)
        returning id as "Id", source_item_id as "SourceItemId";
        """;
    private const string CloseObservedSql = """
        with incoming as (select * from jsonb_to_recordset(cast(@payload as jsonb))
            as input(source text, source_item_id text, source_revision integer, observed_at timestamptz, updated_at timestamptz))
        update sys_work_item as stored set status = 'closed', updated_at = input.updated_at, closed_at = input.updated_at,
            source_revision = coalesce(input.source_revision, stored.source_revision)
        from incoming input
        where stored.source = input.source and stored.source_item_id = input.source_item_id and stored.status = 'open'
          and (input.observed_at is null or stored.updated_at <= input.observed_at)
          and (stored.source_revision is null or input.source_revision is null or input.source_revision >= stored.source_revision);
        """;

    public Task UpsertAsync(WorkItemProjectionInput input) => UpsertManyAsync([input]);

    public async Task UpsertManyAsync(IReadOnlyCollection<WorkItemProjectionInput> inputs)
    {
        if (inputs.Count == 0) return;
        if (inputs.Select(x => x.Source).Distinct(StringComparer.Ordinal).Count() != 1)
            throw new InvalidOperationException("批量 WorkItem 投影必须来自同一个 source。");
        if (inputs.Select(x => x.SourceItemId).Distinct(StringComparer.Ordinal).Count() != inputs.Count)
            throw new InvalidOperationException("批量 WorkItem 投影不能包含重复 sourceItemId。");
        var ownsTransaction = !unitOfWork.IsActive;
        if (ownsTransaction) await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            foreach (var batch in inputs.OrderBy(x => x.SourceItemId, StringComparer.Ordinal).Chunk(3000))
            {
                // PostgreSQL rechecks the predicate after waiting for a conflicting row; assignment replacement uses only RETURNING rows.
                var active = batch.Where(x => x.Assignments.Count != 0).ToList();
                if (active.Count > 0)
                {
                    var payload = JsonSerializer.Serialize(active.Select(input => Flatten(
                        ToEntity(input, now, IdGenerator.New()), input.ObservedAt,
                        input.Assignments.Any(x => x.HandleMode == WorkItemHandleModes.Claimable))), PayloadOptions);
                    var accepted = await db.Ado.SqlQueryAsync<WorkItemIndex>(UpsertSql, new SugarParameter("@payload", payload));
                    var acceptedIds = accepted.ToDictionary(x => x.SourceItemId, x => x.Id, StringComparer.Ordinal);
                    if (accepted.Count > 0)
                    {
                        var itemIds = accepted.Select(x => x.Id).ToArray();
                        await db.Deleteable<WorkItemAssignment>().Where(x => itemIds.Contains(x.WorkItemId)).ExecuteCommandAsync();
                        var assignments = active.Where(input => acceptedIds.ContainsKey(input.SourceItemId))
                            .SelectMany(input => input.Assignments
                                .DistinctBy(x => new { x.AssigneeType, x.AssigneeId, x.AssigneeCode, x.OrgId, x.HandleMode })
                                .Select(assignment => new WorkItemAssignment
                                {
                                    Id = IdGenerator.New(), WorkItemId = acceptedIds[input.SourceItemId],
                                    AssigneeType = assignment.AssigneeType, AssigneeId = assignment.AssigneeId,
                                    AssigneeCode = assignment.AssigneeCode, OrgId = assignment.OrgId ?? input.OrgId,
                                    HandleMode = assignment.HandleMode,
                                    Metadata = assignment.Metadata.Count == 0 ? null : JsonSerializer.Serialize(assignment.Metadata), CreatedAt = now
                                })).ToList();
                        await db.Insertable(assignments).ExecuteCommandAsync();
                    }
                }
                var closable = batch.Where(x => x.Assignments.Count == 0).ToList();
                if (closable.Count > 0)
                {
                    var payload = JsonSerializer.Serialize(closable.Select(input => new
                    {
                        input.Source, input.SourceItemId, input.SourceRevision, input.ObservedAt, UpdatedAt = now
                    }), PayloadOptions);
                    await db.Ado.ExecuteCommandAsync(CloseObservedSql, new SugarParameter("@payload", payload));
                }
            }
            if (ownsTransaction) await unitOfWork.CommitAsync();
        }
        catch
        {
            if (ownsTransaction) await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private static object Flatten(WorkItemIndex row, DateTime? observedAt, bool claimable) => new
    {
        row.Id, row.Source, row.SourceItemId, row.OrgId, row.BusinessSystemCode, row.RequiredPermissionCode,
        row.BizType, row.BizId, row.ContextType, row.ContextId, row.ContextCode, row.ContextName, row.Kind,
        row.Title, row.Summary, row.ActionLabel, row.Actions, row.Priority, row.PriorityWeight, row.Status,
        row.SourceRevision, row.Metadata, row.DueAt, row.CreatedAt, row.UpdatedAt, row.ClosedAt,
        ObservedAt = observedAt, Claimable = claimable
    };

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
