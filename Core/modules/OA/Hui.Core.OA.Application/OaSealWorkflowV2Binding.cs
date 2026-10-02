using System.Text.Json;
using Hui.Core.OA.Entities;
using Hui.Core.System.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

[ExposeServices(typeof(IWorkflowBusinessContractProvider), typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class OaSealWorkflowV2Binding(ISqlSugarClient db) :
    IWorkflowBusinessContractProvider,
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    public bool CanHandle(string bizType) => bizType == OaWorkflowBizTypes.Seal;

    public WorkflowBusinessContract GetContract(string bizType) => new()
    {
        BizType = OaWorkflowBizTypes.Seal,
        ContractVersion = "1",
        Fields =
        [
            new() { Key = "sealId", Label = "印章", DataType = WorkflowDataTypes.Guid },
            new() { Key = "documentTitle", Label = "文件标题", DataType = WorkflowDataTypes.String },
            new() { Key = "copies", Label = "用印份数", DataType = WorkflowDataTypes.Number },
            new() { Key = "purpose", Label = "用印事由", DataType = WorkflowDataTypes.String }
        ],
        Variables =
        [
            new() { Key = "applicantUserId", Label = "申请人", DataType = WorkflowDataTypes.Guid },
            new() { Key = "departmentId", Label = "申请部门", DataType = WorkflowDataTypes.Guid },
            new() { Key = "sealId", Label = "印章", DataType = WorkflowDataTypes.Guid },
            new() { Key = "copies", Label = "用印份数", DataType = WorkflowDataTypes.Number }
        ],
        SummaryFields =
        [
            new() { Key = "requestNo", Label = "申请单号" },
            new() { Key = "documentTitle", Label = "文件标题" },
            new() { Key = "sealName", Label = "印章" },
            new() { Key = "copies", Label = "用印份数" }
        ]
    };

    public async Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        if (!await db.Queryable<OaSeal>().AnyAsync(x => x.Id == request.SealId && x.OrgId == request.OrgId && x.Enabled))
            throw new UserFriendlyException("申请使用的印章不存在或已停用。");
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        return new WorkflowBusinessStartContext
        {
            Title = $"{request.RequestNo} 用印申请",
            OrganizationId = request.OrgId,
            Variables = new Dictionary<string, JsonElement>
            {
                ["applicantUserId"] = JsonSerializer.SerializeToElement(request.ApplicantUserId),
                ["departmentId"] = JsonSerializer.SerializeToElement(request.DepartmentId),
                ["sealId"] = JsonSerializer.SerializeToElement(request.SealId),
                ["copies"] = JsonSerializer.SerializeToElement(request.Copies)
            }
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("用印申请 ID 无效。");
        var row = await db.Queryable<OaSealRequest>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("用印申请不存在。");
        return JsonSerializer.SerializeToElement(new
        {
            sealId = row.SealId,
            documentTitle = row.DocumentTitle,
            copies = row.Copies,
            purpose = row.Purpose
        });
    }

    public async Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("用印申请 ID 无效。");
        var row = await db.Queryable<OaSealRequest, OaSeal>((request, seal) =>
                new object[] { JoinType.Inner, request.SealId == seal.Id })
            .Where((request, seal) => request.Id == id)
            .Select((request, seal) => new { request.RequestNo, request.DocumentTitle, request.Copies, SealName = seal.Name })
            .FirstAsync() ?? throw new UserFriendlyException("用印申请不存在。");
        return new()
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(row.RequestNo),
            ["documentTitle"] = JsonSerializer.SerializeToElement(row.DocumentTitle),
            ["sealName"] = JsonSerializer.SerializeToElement(row.SealName),
            ["copies"] = JsonSerializer.SerializeToElement(row.Copies)
        };
    }

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context) =>
        throw new UserFriendlyException("用印申请在审批节点不允许直接修改业务字段。");

    public async Task OnStartedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return;
        var changed = await db.Updateable<OaSealRequest>()
            .SetColumns(x => new OaSealRequest
            {
                Status = OaRequestStatuses.Pending,
                WorkflowInstanceId = context.InstanceId,
                SubmittedAt = context.OccurredAt,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id && (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
            .ExecuteCommandAsync();
        if (changed == 0) throw new UserFriendlyException("用印申请已被其他人提交或状态已变化，请刷新后重试。");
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

    private async Task<OaSealRequest> LoadAsync(WorkflowBusinessContext context, bool requireSubmittable)
    {
        if (!Guid.TryParse(context.BizId, out var id)) throw new UserFriendlyException("用印申请 ID 无效。");
        var row = await db.Queryable<OaSealRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == context.UserId)
            .FirstAsync() ?? throw new UserFriendlyException("用印申请不存在或无权操作。");
        if (requireSubmittable && row.Status is not OaRequestStatuses.Draft and not OaRequestStatuses.Rejected)
            throw new UserFriendlyException("当前用印申请状态不能提交。");
        return row;
    }

    private Task TransitAsync(WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return Task.CompletedTask;
        var update = db.Updateable<OaSealRequest>()
            .SetColumns(x => new OaSealRequest
            {
                Status = status,
                WorkflowInstanceId = context.InstanceId,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id);
        if (approved) update = update.SetColumns(x => new OaSealRequest { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaSealRequest { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }
}
