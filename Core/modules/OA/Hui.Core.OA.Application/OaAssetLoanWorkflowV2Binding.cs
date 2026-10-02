using System.Text.Json;
using Hui.Core.OA.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

[ExposeServices(typeof(IWorkflowBusinessContractProvider), typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class OaAssetLoanWorkflowV2Binding(ISqlSugarClient db) :
    IWorkflowBusinessContractProvider,
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    public bool CanHandle(string bizType) => bizType == OaWorkflowBizTypes.AssetLoan;

    public WorkflowBusinessContract GetContract(string bizType) => new()
    {
        BizType = OaWorkflowBizTypes.AssetLoan,
        ContractVersion = "1",
        Fields =
        [
            new() { Key = "assetId", Label = "资产", DataType = WorkflowDataTypes.Guid },
            new() { Key = "purpose", Label = "借用用途", DataType = WorkflowDataTypes.String },
            new() { Key = "expectedReturnAt", Label = "预计归还时间", DataType = WorkflowDataTypes.DateTime }
        ],
        Variables =
        [
            new() { Key = "applicantUserId", Label = "申请人", DataType = WorkflowDataTypes.Guid },
            new() { Key = "departmentId", Label = "申请部门", DataType = WorkflowDataTypes.Guid },
            new() { Key = "assetId", Label = "资产", DataType = WorkflowDataTypes.Guid },
            new() { Key = "purpose", Label = "借用用途", DataType = WorkflowDataTypes.String },
            new() { Key = "expectedReturnAt", Label = "预计归还时间", DataType = WorkflowDataTypes.DateTime, Dynamic = true }
        ],
        SummaryFields =
        [
            new() { Key = "requestNo", Label = "申请单号" },
            new() { Key = "assetName", Label = "资产" },
            new() { Key = "purpose", Label = "借用用途" },
            new() { Key = "expectedReturnAt", Label = "预计归还时间" }
        ]
    };

    public async Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        if (!await db.Queryable<OaAsset>().AnyAsync(x =>
                x.Id == request.AssetId && x.OrgId == request.OrgId && x.Enabled))
            throw new UserFriendlyException("申请借用的资产不存在或已停用。");
        if (request.ExpectedReturnAt <= DateTime.UtcNow)
            throw new UserFriendlyException("预计归还时间必须晚于当前时间。");
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        return new WorkflowBusinessStartContext
        {
            Title = $"{request.RequestNo} 资产借用申请",
            OrganizationId = request.OrgId,
            Variables = new Dictionary<string, JsonElement>
            {
                ["applicantUserId"] = JsonSerializer.SerializeToElement(request.ApplicantUserId),
                ["departmentId"] = JsonSerializer.SerializeToElement(request.DepartmentId),
                ["assetId"] = JsonSerializer.SerializeToElement(request.AssetId),
                ["purpose"] = JsonSerializer.SerializeToElement(request.Purpose),
                ["expectedReturnAt"] = JsonSerializer.SerializeToElement(request.ExpectedReturnAt)
            }
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("资产借用申请 ID 无效。");
        var row = await db.Queryable<OaAssetLoan>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("资产借用申请不存在。");
        return JsonSerializer.SerializeToElement(new
        {
            assetId = row.AssetId,
            purpose = row.Purpose,
            expectedReturnAt = row.ExpectedReturnAt
        });
    }

    public async Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("资产借用申请 ID 无效。");
        var row = await db.Queryable<OaAssetLoan, OaAsset>((loan, asset) =>
                new object[] { JoinType.Inner, loan.AssetId == asset.Id })
            .Where((loan, asset) => loan.Id == id)
            .Select((loan, asset) => new { loan.RequestNo, loan.Purpose, loan.ExpectedReturnAt, AssetName = asset.Name })
            .FirstAsync() ?? throw new UserFriendlyException("资产借用申请不存在。");
        return new()
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(row.RequestNo),
            ["assetName"] = JsonSerializer.SerializeToElement(row.AssetName),
            ["purpose"] = JsonSerializer.SerializeToElement(row.Purpose),
            ["expectedReturnAt"] = JsonSerializer.SerializeToElement(row.ExpectedReturnAt)
        };
    }

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context) =>
        throw new UserFriendlyException("资产借用申请在审批节点不允许直接修改业务字段。");

    public async Task OnStartedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return;
        var changed = await db.Updateable<OaAssetLoan>()
            .SetColumns(x => new OaAssetLoan
            {
                Status = OaRequestStatuses.Pending,
                WorkflowInstanceId = context.InstanceId,
                SubmittedAt = context.OccurredAt,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id && (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
            .ExecuteCommandAsync();
        if (changed != 1) throw new UserFriendlyException("资产借用申请已被其他人提交或状态已变化，请刷新后重试。");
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

    private async Task<OaAssetLoan> LoadAsync(WorkflowBusinessContext context, bool requireSubmittable)
    {
        if (!Guid.TryParse(context.BizId, out var id)) throw new UserFriendlyException("资产借用申请 ID 无效。");
        var row = await db.Queryable<OaAssetLoan>()
            .Where(x => x.Id == id && x.ApplicantUserId == context.UserId)
            .FirstAsync() ?? throw new UserFriendlyException("资产借用申请不存在或无权操作。");
        if (requireSubmittable && row.Status is not OaRequestStatuses.Draft and not OaRequestStatuses.Rejected)
            throw new UserFriendlyException("当前资产借用申请状态不能提交。");
        return row;
    }

    private Task TransitAsync(WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return Task.CompletedTask;
        var update = db.Updateable<OaAssetLoan>()
            .SetColumns(x => new OaAssetLoan
            {
                Status = status,
                WorkflowInstanceId = context.InstanceId,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id);
        if (approved) update = update.SetColumns(x => new OaAssetLoan { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaAssetLoan { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }
}
