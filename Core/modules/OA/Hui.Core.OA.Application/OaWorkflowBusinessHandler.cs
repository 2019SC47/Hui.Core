using Hui.Core.OA.Entities;
using Hui.Core.System.Notifications;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

public sealed class OaWorkflowBusinessHandler(
    ISqlSugarClient db,
    NotificationService notificationService) : IWorkflowBusinessHandler, ITransientDependency
{
    public bool CanHandle(string bizType) =>
        bizType is OaWorkflowBizTypes.Leave or OaWorkflowBizTypes.Trip or OaWorkflowBizTypes.Expense;

    public async Task HandleStatusChangedAsync(WorkflowBusinessStatusChangedContext context)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return;
        var status = context.Status switch
        {
            WorkflowInstanceStatuses.Running => OaRequestStatuses.Pending,
            WorkflowInstanceStatuses.Approved => OaRequestStatuses.Approved,
            WorkflowInstanceStatuses.Rejected => OaRequestStatuses.Rejected,
            WorkflowInstanceStatuses.Cancelled => OaRequestStatuses.Canceled,
            _ => (short?)null
        };
        if (!status.HasValue) return;

        await (context.BizType switch
        {
            OaWorkflowBizTypes.Leave => UpdateLeaveAsync(id, context.InstanceId, status.Value, context.ChangedAt),
            OaWorkflowBizTypes.Trip => UpdateTripAsync(id, context.InstanceId, status.Value, context.ChangedAt),
            OaWorkflowBizTypes.Expense => UpdateExpenseAsync(id, context.InstanceId, status.Value, context.ChangedAt),
            _ => Task.CompletedTask
        });

        if (status == OaRequestStatuses.Pending) return;
        var target = await GetNotificationTargetAsync(context.BizType, id);
        if (target == null) return;
        var resultText = status switch
        {
            OaRequestStatuses.Approved => "已通过",
            OaRequestStatuses.Rejected => "已驳回",
            OaRequestStatuses.Canceled => "已撤销",
            _ => "状态已更新"
        };
        await notificationService.CreateAsync(new CreateNotificationInput
        {
            UserId = target.UserId,
            ActorUserId = context.OperatorUserId,
            Type = NotificationTypes.System,
            Title = $"{target.TypeName}{resultText}",
            Content = $"{target.TypeName} {target.RequestNo} {resultText}。",
            BizType = context.BizType,
            BizId = id
        });
    }

    private async Task<OaRequestNotificationTarget?> GetNotificationTargetAsync(string bizType, Guid id)
    {
        if (bizType == OaWorkflowBizTypes.Leave)
        {
            var row = await db.Queryable<OaLeaveRequest>().Where(x => x.Id == id).FirstAsync();
            return row == null ? null : new OaRequestNotificationTarget(row.ApplicantUserId, row.RequestNo, "请假申请");
        }
        if (bizType == OaWorkflowBizTypes.Trip)
        {
            var row = await db.Queryable<OaTripRequest>().Where(x => x.Id == id).FirstAsync();
            return row == null ? null : new OaRequestNotificationTarget(row.ApplicantUserId, row.RequestNo, "出差申请");
        }
        if (bizType == OaWorkflowBizTypes.Expense)
        {
            var row = await db.Queryable<OaExpenseRequest>().Where(x => x.Id == id).FirstAsync();
            return row == null ? null : new OaRequestNotificationTarget(row.ApplicantUserId, row.RequestNo, "报销申请");
        }
        return null;
    }

    private Task UpdateLeaveAsync(Guid id, Guid instanceId, short status, DateTime changedAt)
    {
        var update = db.Updateable<OaLeaveRequest>()
            .SetColumns(x => new OaLeaveRequest
            {
                Status = status,
                WorkflowInstanceId = instanceId,
                UpdatedAt = changedAt
            })
            .Where(x => x.Id == id);
        if (status == OaRequestStatuses.Approved)
            update = update.SetColumns(x => new OaLeaveRequest { ApprovedAt = changedAt });
        if (status == OaRequestStatuses.Canceled)
            update = update.SetColumns(x => new OaLeaveRequest { CanceledAt = changedAt });
        return update.ExecuteCommandAsync();
    }

    private Task UpdateTripAsync(Guid id, Guid instanceId, short status, DateTime changedAt)
    {
        var update = db.Updateable<OaTripRequest>()
            .SetColumns(x => new OaTripRequest
            {
                Status = status,
                WorkflowInstanceId = instanceId,
                UpdatedAt = changedAt
            })
            .Where(x => x.Id == id);
        if (status == OaRequestStatuses.Approved)
            update = update.SetColumns(x => new OaTripRequest { ApprovedAt = changedAt });
        if (status == OaRequestStatuses.Canceled)
            update = update.SetColumns(x => new OaTripRequest { CanceledAt = changedAt });
        return update.ExecuteCommandAsync();
    }

    private Task UpdateExpenseAsync(Guid id, Guid instanceId, short status, DateTime changedAt)
    {
        var update = db.Updateable<OaExpenseRequest>()
            .SetColumns(x => new OaExpenseRequest
            {
                Status = status,
                WorkflowInstanceId = instanceId,
                UpdatedAt = changedAt
            })
            .Where(x => x.Id == id);
        if (status == OaRequestStatuses.Approved)
            update = update.SetColumns(x => new OaExpenseRequest { ApprovedAt = changedAt });
        if (status == OaRequestStatuses.Canceled)
            update = update.SetColumns(x => new OaExpenseRequest { CanceledAt = changedAt });
        return update.ExecuteCommandAsync();
    }

    private sealed record OaRequestNotificationTarget(Guid UserId, string RequestNo, string TypeName);
}
