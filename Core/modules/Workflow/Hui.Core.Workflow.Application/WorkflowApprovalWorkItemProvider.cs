using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

[ExposeServices(typeof(IWorkItemProvider))]
public sealed class WorkflowApprovalWorkItemProvider(ISqlSugarClient db) : IWorkItemProvider, ITransientDependency
{
    public async Task<WorkItemProviderResult> GetPendingAsync(Guid userId, Guid? orgId, WorkItemProviderQuery input)
    {
        if (!Matches(input.Source, WorkItemSources.Workflow) ||
            !string.IsNullOrWhiteSpace(input.Kind) &&
            !string.Equals(input.Kind, WorkItemKinds.Approval, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(input.Kind, WorkItemKinds.Task, StringComparison.OrdinalIgnoreCase))
            return new WorkItemProviderResult();

        var keyword = input.Keyword?.Trim();
        var query = db.Queryable<WorkflowTask, WorkflowTaskActor, WorkflowInstance>((task, actor, instance) =>
                task.Id == actor.TaskId && task.InstanceId == instance.Id)
            .Where((task, actor, instance) =>
                actor.UserId == userId &&
                actor.Status == "pending" &&
                task.Status == WorkflowTaskStatuses.Pending &&
                instance.Status == WorkflowInstanceStatuses.Running)
            .WhereIF(string.Equals(input.Kind, WorkItemKinds.Approval, StringComparison.OrdinalIgnoreCase),
                (task, actor, instance) => actor.ActorType != WorkflowTaskActorTypes.Starter)
            .WhereIF(string.Equals(input.Kind, WorkItemKinds.Task, StringComparison.OrdinalIgnoreCase),
                (task, actor, instance) => actor.ActorType == WorkflowTaskActorTypes.Starter)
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
                actor.ActorType,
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
                Kind = x.ActorType == WorkflowTaskActorTypes.Starter ? WorkItemKinds.Task : WorkItemKinds.Approval,
                BusinessSystemCode = x.BusinessSystemCode,
                BizType = x.BizType,
                BizId = x.BizId,
                ContextId = x.InstanceId.ToString(),
                ContextName = x.InstanceNo,
                Title = x.Title,
                Summary = x.ActorType == WorkflowTaskActorTypes.Starter
                    ? "申请已退回，请修改后重新提交"
                    : string.IsNullOrWhiteSpace(x.CurrentSummary) ? x.TaskName : x.CurrentSummary,
                ActionLabel = x.ActorType == WorkflowTaskActorTypes.Starter ? "修改并重新提交" : $"待{x.TaskName}",
                Actions = x.ActorType == WorkflowTaskActorTypes.Starter
                    ? [new WorkItemActionDto
                    {
                        Code = WorkItemActionCodes.WorkflowReturnedFormOpen,
                        Label = "继续修改",
                        Behavior = WorkItemActionBehaviors.Navigate,
                        IsPrimary = true
                    }]
                    : [
                        new WorkItemActionDto
                        {
                            Code = WorkItemActionCodes.WorkflowTaskOpen,
                            Label = "办理审批",
                            Behavior = WorkItemActionBehaviors.Navigate,
                            IsPrimary = true
                        },
                        new WorkItemActionDto { Code = WorkItemActionCodes.WorkflowApprove, Label = "同意" },
                        new WorkItemActionDto { Code = WorkItemActionCodes.WorkflowReject, Label = "驳回" }
                    ],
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
