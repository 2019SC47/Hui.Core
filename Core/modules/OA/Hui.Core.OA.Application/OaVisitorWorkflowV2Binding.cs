using System.Text.Json;
using Hui.Core.OA.Entities;
using Hui.Core.System.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

[ExposeServices(typeof(IWorkflowBusinessContractProvider), typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class OaVisitorWorkflowV2Binding(ISqlSugarClient db) :
    IWorkflowBusinessContractProvider,
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    public bool CanHandle(string bizType) => bizType == OaWorkflowBizTypes.Visitor;

    public WorkflowBusinessContract GetContract(string bizType) => new()
    {
        BizType = OaWorkflowBizTypes.Visitor,
        ContractVersion = "1",
        Fields =
        [
            new() { Key = "visitorName", Label = "访客姓名", DataType = WorkflowDataTypes.String },
            new() { Key = "hostEmployeeId", Label = "受访人", DataType = WorkflowDataTypes.Guid },
            new() { Key = "startAt", Label = "开始时间", DataType = WorkflowDataTypes.DateTime },
            new() { Key = "endAt", Label = "结束时间", DataType = WorkflowDataTypes.DateTime },
            new() { Key = "purpose", Label = "来访事由", DataType = WorkflowDataTypes.String }
        ],
        Variables =
        [
            new() { Key = "applicantUserId", Label = "申请人", DataType = WorkflowDataTypes.Guid },
            new() { Key = "departmentId", Label = "申请部门", DataType = WorkflowDataTypes.Guid },
            new() { Key = "hostEmployeeId", Label = "受访人", DataType = WorkflowDataTypes.Guid },
            new() { Key = "startAt", Label = "开始时间", DataType = WorkflowDataTypes.DateTime, Dynamic = true },
            new() { Key = "endAt", Label = "结束时间", DataType = WorkflowDataTypes.DateTime, Dynamic = true }
        ],
        SummaryFields =
        [
            new() { Key = "requestNo", Label = "申请单号" },
            new() { Key = "visitorName", Label = "访客" },
            new() { Key = "hostEmployeeName", Label = "受访人" },
            new() { Key = "startAt", Label = "开始时间" }
        ]
    };

    public async Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        if (request.EndAt <= request.StartAt || request.EndAt <= DateTime.UtcNow)
            throw new UserFriendlyException("访客时间范围无效或已结束。");
        if (!await db.Queryable<SEmployee>().AnyAsync(x =>
                x.Id == request.HostEmployeeId && x.OrgId == request.OrgId && x.State == 1))
            throw new UserFriendlyException("受访人不是当前组织有效员工。");
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        return new WorkflowBusinessStartContext
        {
            Title = $"{request.RequestNo} 访客申请",
            OrganizationId = request.OrgId,
            Variables = new Dictionary<string, JsonElement>
            {
                ["applicantUserId"] = JsonSerializer.SerializeToElement(request.ApplicantUserId),
                ["departmentId"] = JsonSerializer.SerializeToElement(request.DepartmentId),
                ["hostEmployeeId"] = JsonSerializer.SerializeToElement(request.HostEmployeeId),
                ["startAt"] = JsonSerializer.SerializeToElement(request.StartAt),
                ["endAt"] = JsonSerializer.SerializeToElement(request.EndAt)
            }
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("访客申请 ID 无效。");
        var row = await db.Queryable<OaVisitorRequest>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("访客申请不存在。");
        return JsonSerializer.SerializeToElement(new
        {
            visitorName = row.VisitorName,
            hostEmployeeId = row.HostEmployeeId,
            startAt = row.StartAt,
            endAt = row.EndAt,
            purpose = row.Purpose
        });
    }

    public async Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("访客申请 ID 无效。");
        var row = await db.Queryable<OaVisitorRequest, SEmployee>((request, host) =>
                new object[] { JoinType.Inner, request.HostEmployeeId == host.Id })
            .Where((request, host) => request.Id == id)
            .Select((request, host) => new
            {
                request.RequestNo,
                request.VisitorName,
                request.StartAt,
                HostEmployeeName = host.Name
            }).FirstAsync() ?? throw new UserFriendlyException("访客申请不存在。");
        return new()
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(row.RequestNo),
            ["visitorName"] = JsonSerializer.SerializeToElement(row.VisitorName),
            ["hostEmployeeName"] = JsonSerializer.SerializeToElement(row.HostEmployeeName),
            ["startAt"] = JsonSerializer.SerializeToElement(row.StartAt)
        };
    }

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context) =>
        throw new UserFriendlyException("访客申请在审批节点不允许直接修改业务字段。");

    public async Task OnStartedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return;
        var changed = await db.Updateable<OaVisitorRequest>()
            .SetColumns(x => new OaVisitorRequest
            {
                Status = OaRequestStatuses.Pending,
                WorkflowInstanceId = context.InstanceId,
                SubmittedAt = context.OccurredAt,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id && (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
            .ExecuteCommandAsync();
        if (changed != 1) throw new UserFriendlyException("访客申请已被其他人提交或状态已变化，请刷新后重试。");
    }

    public Task OnReturnedAsync(WorkflowBusinessLifecycleContext context)
    {
        var status = string.Equals(context.Action, "returnToStarter", StringComparison.OrdinalIgnoreCase)
            ? OaRequestStatuses.Rejected
            : OaRequestStatuses.Pending;
        return TransitAsync(context, status, false, false);
    }

    public Task OnCompletedAsync(WorkflowBusinessLifecycleContext context) =>
        context.Action == WorkflowActions.Reject
            ? TransitAsync(context, OaRequestStatuses.Rejected, false, false)
            : TransitAsync(context, OaRequestStatuses.Approved, true, false);

    public Task OnCancelledAsync(WorkflowBusinessLifecycleContext context) =>
        TransitAsync(context, OaRequestStatuses.Canceled, false, true);

    public Task OnTerminatedAsync(WorkflowBusinessLifecycleContext context) =>
        TransitAsync(context, OaRequestStatuses.Canceled, false, true);

    private async Task<OaVisitorRequest> LoadAsync(WorkflowBusinessContext context, bool requireSubmittable)
    {
        if (!Guid.TryParse(context.BizId, out var id)) throw new UserFriendlyException("访客申请 ID 无效。");
        var row = await db.Queryable<OaVisitorRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == context.UserId)
            .FirstAsync() ?? throw new UserFriendlyException("访客申请不存在或无权操作。");
        if (requireSubmittable && row.Status is not OaRequestStatuses.Draft and not OaRequestStatuses.Rejected)
            throw new UserFriendlyException("当前访客申请状态不能提交。");
        return row;
    }

    private Task TransitAsync(WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return Task.CompletedTask;
        var update = db.Updateable<OaVisitorRequest>()
            .SetColumns(x => new OaVisitorRequest
            {
                Status = status,
                WorkflowInstanceId = context.InstanceId,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id);
        if (approved) update = update.SetColumns(x => new OaVisitorRequest { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaVisitorRequest { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }
}
