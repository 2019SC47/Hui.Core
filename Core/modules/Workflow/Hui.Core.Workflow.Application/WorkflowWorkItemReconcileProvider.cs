using Hui.Core.Workflow.Entities;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Workflow;

[ExposeServices(typeof(IWorkItemReconcileProvider))]
public sealed class WorkflowWorkItemReconcileProvider(
    ISqlSugarClient db,
    IWorkItemProjectionWriter writer) : IWorkItemReconcileProvider, ITransientDependency
{
    public string Source => WorkItemSources.Workflow;

    public async Task<WorkItemReconcileResult> ReconcileAsync(
        WorkItemReconcileContext context,
        CancellationToken cancellationToken = default)
    {
        var rows = await db.Queryable<WorkflowTask, WorkflowInstance>((task, instance) => task.InstanceId == instance.Id)
            .Where((task, instance) => task.Status == WorkflowTaskStatuses.Pending &&
                instance.Status == WorkflowInstanceStatuses.Running)
            .Select((task, instance) => new
            {
                task.Id,
                task.TaskName,
                task.ApprovalMode,
                task.DueAt,
                task.CreatedAt,
                InstanceId = instance.Id,
                instance.OrgId,
                instance.BusinessSystemCode,
                instance.BizType,
                instance.BizId,
                instance.InstanceNo,
                instance.Title,
                instance.CurrentSummary,
                instance.Priority
            })
            .ToListAsync(cancellationToken);
        var taskIds = rows.Select(x => x.Id).ToList();
        var actors = taskIds.Count == 0
            ? []
            : await db.Queryable<WorkflowTaskActor>()
                .Where(x => taskIds.Contains(x.TaskId) && x.Status == "pending")
                .ToListAsync(cancellationToken);
        var actorMap = actors.GroupBy(x => x.TaskId).ToDictionary(x => x.Key, x => x.ToList());

        var inputs = rows.Select(row =>
        {
            var taskActors = actorMap.GetValueOrDefault(row.Id, []);
            var starterRevision = taskActors.Any(actor => actor.ActorType == WorkflowTaskActorTypes.Starter);
            return new WorkItemProjectionInput
            {
                Source = Source,
                SourceItemId = row.Id.ToString(),
                OrgId = row.OrgId,
                BusinessSystemCode = row.BusinessSystemCode,
                BizType = row.BizType,
                BizId = row.BizId,
                ContextType = "workflow.instance",
                ContextId = row.InstanceId.ToString(),
                ContextCode = row.InstanceNo,
                ContextName = row.InstanceNo,
                Kind = starterRevision ? WorkItemKinds.Task : WorkItemKinds.Approval,
                Title = row.Title,
                Summary = starterRevision
                    ? "申请已退回，请修改后重新提交"
                    : string.IsNullOrWhiteSpace(row.CurrentSummary) ? row.TaskName : row.CurrentSummary,
                ActionLabel = starterRevision ? "修改并重新提交" : $"待{row.TaskName}",
                Actions = starterRevision
                    ?
                    [
                        new WorkItemActionDto
                        {
                            Code = WorkItemActionCodes.WorkflowReturnedFormOpen,
                            Label = "继续修改",
                            Behavior = WorkItemActionBehaviors.Navigate,
                            IsPrimary = true
                        }
                    ]
                    :
                    [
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
                Priority = row.Priority,
                DueAt = row.DueAt,
                CreatedAt = row.CreatedAt,
                ObservedAt = context.OccurredAt,
                Assignments = taskActors
                    .Select(actor => actor.UserId)
                    .Distinct()
                    .Select(userId => new WorkItemAssignmentInput
                    {
                        AssigneeType = WorkItemAssigneeTypes.User,
                        AssigneeId = userId,
                        OrgId = row.OrgId,
                        HandleMode = starterRevision || row.ApprovalMode != WorkflowNodeApprovalModes.Any
                            ? WorkItemHandleModes.Dedicated
                            : WorkItemHandleModes.SharedAny
                    })
                    .ToList()
            };
        }).ToList();
        await writer.UpsertManyAsync(inputs);

        return new WorkItemReconcileResult
        {
            Source = Source,
            ScannedCount = rows.Count,
            UpsertedCount = inputs.Count,
            ActiveSourceItemIds = inputs.Select(x => x.SourceItemId).ToList()
        };
    }
}
