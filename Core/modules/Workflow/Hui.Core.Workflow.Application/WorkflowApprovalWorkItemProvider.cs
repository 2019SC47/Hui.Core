using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

[ExposeServices(typeof(IWorkItemProvider))]
public sealed class WorkflowApprovalWorkItemProvider(ISqlSugarClient db) : IWorkItemProvider, ITransientDependency
{
    public async Task<WorkItemProviderResult> GetPendingAsync(Guid userId, Guid? orgId, WorkItemProviderQuery input)
    {
        if (!Matches(input.Source, WorkItemSources.Workflow) || !Matches(input.Kind, WorkItemKinds.Approval))
            return new WorkItemProviderResult();

        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<WorkflowTask, WorkflowTaskActor, WorkflowInstance>((task, actor, instance) =>
                task.Id == actor.TaskId && task.InstanceId == instance.Id)
            .Where((task, actor, instance) =>
                actor.UserId == userId &&
                actor.Status == "pending" &&
                task.Status == WorkflowTaskStatuses.Pending &&
                instance.Status == WorkflowInstanceStatuses.Running)
            .WhereIF(orgId.HasValue, (task, actor, instance) => instance.OrgId == orgId)
            .WhereIF(!string.IsNullOrWhiteSpace(input.BusinessSystemCode),
                (task, actor, instance) => instance.BusinessSystemCode == input.BusinessSystemCode)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), (task, actor, instance) =>
                instance.Title.Contains(keyword!) || instance.InstanceNo.Contains(keyword!) || task.TaskName.Contains(keyword!));

        RefAsync<int> total = 0;
        var rows = await query
            .OrderBy((task, actor, instance) => task.CreatedAt, OrderByType.Desc)
            .Select((task, actor, instance) => new
            {
                task.Id,
                task.TaskName,
                task.DueAt,
                task.CreatedAt,
                InstanceId = instance.Id,
                instance.BusinessSystemCode,
                instance.BizType,
                instance.BizId,
                instance.Title,
                instance.CurrentSummary,
                instance.Priority,
                instance.InstanceNo
            })
            .ToPageListAsync(1, input.Take, total);

        var now = DateTime.UtcNow;
        return new WorkItemProviderResult
        {
            TotalCount = total.Value,
            Items = rows.Select(x => new WorkItemDto
            {
                Id = x.Id,
                Source = WorkItemSources.Workflow,
                Kind = WorkItemKinds.Approval,
                BusinessSystemCode = x.BusinessSystemCode,
                BizType = x.BizType,
                BizId = x.BizId,
                ContextId = x.InstanceId.ToString(),
                ContextName = x.InstanceNo,
                Title = x.Title,
                Summary = string.IsNullOrWhiteSpace(x.CurrentSummary) ? x.TaskName : x.CurrentSummary,
                ActionLabel = $"待{x.TaskName}",
                Priority = x.Priority,
                DueAt = x.DueAt,
                CreatedAt = x.CreatedAt,
                IsOverdue = x.DueAt.HasValue && x.DueAt.Value < now
            }).ToList()
        };
    }

    private static bool Matches(string? filter, string value) =>
        string.IsNullOrWhiteSpace(filter) || string.Equals(filter.Trim(), value, StringComparison.OrdinalIgnoreCase);
}
