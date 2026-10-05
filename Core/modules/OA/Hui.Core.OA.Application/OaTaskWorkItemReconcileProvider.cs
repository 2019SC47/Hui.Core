using Hui.Core.OA.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

[ExposeServices(typeof(IWorkItemReconcileProvider))]
public sealed class OaTaskWorkItemReconcileProvider(
    ISqlSugarClient db,
    IWorkItemProjectionWriter writer) : IWorkItemReconcileProvider, ITransientDependency
{
    public string Source => WorkItemSources.OaTask;

    public async Task<WorkItemReconcileResult> ReconcileAsync(
        WorkItemReconcileContext context,
        CancellationToken cancellationToken = default)
    {
        var rows = await db.Queryable<OaTask, OaProject>((task, project) => task.ProjectId == project.Id)
            .Where((task, project) => task.Status == "TODO" && task.AssigneeUserId.HasValue && project.Status == "ACTIVE")
            .Select((task, project) => new
            {
                task.Id,
                task.OrgId,
                task.ProjectId,
                task.Title,
                task.Description,
                task.AssigneeUserId,
                task.DueAt,
                task.Revision,
                task.CreatedAt,
                ProjectCode = project.Code,
                ProjectName = project.Name
            })
            .ToListAsync(cancellationToken);
        var now = context.OccurredAt;
        var inputs = rows.Select(row => new WorkItemProjectionInput
        {
            Source = Source,
            SourceItemId = row.Id.ToString(),
            OrgId = row.OrgId,
            BusinessSystemCode = "oa",
            BizType = "oa.project.task",
            BizId = row.Id.ToString(),
            ContextType = "oa.project",
            ContextId = row.ProjectId.ToString(),
            ContextCode = row.ProjectCode,
            ContextName = row.ProjectName,
            Kind = WorkItemKinds.Task,
            Title = row.Title,
            Summary = row.Description,
            ActionLabel = "待完成",
            Actions =
            [
                new WorkItemActionDto
                {
                    Code = WorkItemActionCodes.OaTaskComplete,
                    Label = "完成任务",
                    Behavior = WorkItemActionBehaviors.Command,
                    IsPrimary = true
                }
            ],
            Priority = PriorityOf(row.DueAt, now),
            SourceRevision = row.Revision,
            DueAt = row.DueAt,
            CreatedAt = row.CreatedAt,
            ObservedAt = context.OccurredAt,
            Assignments =
            [
                new WorkItemAssignmentInput
                {
                    AssigneeType = WorkItemAssigneeTypes.User,
                    AssigneeId = row.AssigneeUserId!.Value,
                    OrgId = row.OrgId,
                    HandleMode = WorkItemHandleModes.Dedicated
                }
            ]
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

    private static string PriorityOf(DateTime? dueAt, DateTime now)
    {
        if (!dueAt.HasValue) return "normal";
        if (dueAt.Value < now) return "urgent";
        return dueAt.Value <= now.AddDays(3) ? "high" : "normal";
    }
}
