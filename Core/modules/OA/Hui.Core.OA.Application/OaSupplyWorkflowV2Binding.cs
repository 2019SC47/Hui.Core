using System.Text.Json;
using Hui.Core.OA.Entities;
using Hui.Core.System.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.OA;

[ExposeServices(typeof(IWorkflowBusinessContractProvider), typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class OaSupplyWorkflowV2Binding(ISqlSugarClient db) :
    IWorkflowBusinessContractProvider,
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    public bool CanHandle(string bizType) => bizType == OaWorkflowBizTypes.Supply;

    public WorkflowBusinessContract GetContract(string bizType) => new()
    {
        BizType = OaWorkflowBizTypes.Supply,
        ContractVersion = "1",
        Fields =
        [
            new() { Key = "purpose", Label = "领用事由", DataType = WorkflowDataTypes.String },
            new() { Key = "items.supplyId", Label = "办公用品", DataType = WorkflowDataTypes.Guid, Collection = true },
            new() { Key = "items.quantity", Label = "领用数量", DataType = WorkflowDataTypes.Decimal, Collection = true }
        ],
        Variables =
        [
            new() { Key = "applicantUserId", Label = "申请人", DataType = WorkflowDataTypes.Guid },
            new() { Key = "departmentId", Label = "申请部门", DataType = WorkflowDataTypes.Guid },
            new() { Key = "itemCount", Label = "明细行数", DataType = WorkflowDataTypes.Number },
            new() { Key = "totalQuantity", Label = "总数量", DataType = WorkflowDataTypes.Decimal }
        ],
        SummaryFields =
        [
            new() { Key = "requestNo", Label = "申请单号" },
            new() { Key = "purpose", Label = "领用事由" },
            new() { Key = "itemCount", Label = "明细行数" },
            new() { Key = "totalQuantity", Label = "总数量" }
        ]
    };

    public async Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        var items = await db.Queryable<OaSupplyRequestItem>().Where(x => x.RequestId == request.Id).ToListAsync();
        if (items.Count == 0) throw new UserFriendlyException("领用申请明细为空。");
        var supplyIds = items.Select(x => x.SupplyId).ToList();
        var validCount = await db.Queryable<OaSupply>()
            .CountAsync(x => x.OrgId == request.OrgId && x.Enabled && supplyIds.Contains(x.Id));
        if (validCount != supplyIds.Count) throw new UserFriendlyException("领用申请包含不存在或已停用的办公用品。");
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var request = await LoadAsync(context, true);
        var items = await db.Queryable<OaSupplyRequestItem>().Where(x => x.RequestId == request.Id).ToListAsync();
        return new WorkflowBusinessStartContext
        {
            Title = $"{request.RequestNo} 办公用品领用",
            OrganizationId = request.OrgId,
            Variables = new Dictionary<string, JsonElement>
            {
                ["applicantUserId"] = JsonSerializer.SerializeToElement(request.ApplicantUserId),
                ["departmentId"] = JsonSerializer.SerializeToElement(request.DepartmentId),
                ["itemCount"] = JsonSerializer.SerializeToElement(items.Count),
                ["totalQuantity"] = JsonSerializer.SerializeToElement(items.Sum(x => x.Quantity))
            }
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("领用申请 ID 无效。");
        var request = await db.Queryable<OaSupplyRequest>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("领用申请不存在。");
        var items = await db.Queryable<OaSupplyRequestItem, OaSupply>((item, supply) =>
                new object[] { JoinType.Inner, item.SupplyId == supply.Id })
            .Where((item, supply) => item.RequestId == id)
            .OrderBy((item, supply) => item.LineNo)
            .Select((item, supply) => new { item.SupplyId, SupplyName = supply.Name, item.Quantity, supply.Unit })
            .ToListAsync();
        return JsonSerializer.SerializeToElement(new { request.Purpose, items });
    }

    public async Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("领用申请 ID 无效。");
        var request = await db.Queryable<OaSupplyRequest>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("领用申请不存在。");
        var items = await db.Queryable<OaSupplyRequestItem>().Where(x => x.RequestId == id).ToListAsync();
        return new()
        {
            ["requestNo"] = JsonSerializer.SerializeToElement(request.RequestNo),
            ["purpose"] = JsonSerializer.SerializeToElement(request.Purpose),
            ["itemCount"] = JsonSerializer.SerializeToElement(items.Count),
            ["totalQuantity"] = JsonSerializer.SerializeToElement(items.Sum(x => x.Quantity))
        };
    }

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context) =>
        throw new UserFriendlyException("办公用品领用申请在审批节点不允许直接修改业务字段。");

    public async Task OnStartedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return;
        var changed = await db.Updateable<OaSupplyRequest>()
            .SetColumns(x => new OaSupplyRequest
            {
                Status = OaRequestStatuses.Pending,
                WorkflowInstanceId = context.InstanceId,
                SubmittedAt = context.OccurredAt,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id && (x.Status == OaRequestStatuses.Draft || x.Status == OaRequestStatuses.Rejected))
            .ExecuteCommandAsync();
        if (changed != 1) throw new UserFriendlyException("领用申请状态已变化，流程启动已回滚。");
    }

    public Task OnReturnedAsync(WorkflowBusinessLifecycleContext context) =>
        string.Equals(context.Action, "returnToStarter", StringComparison.OrdinalIgnoreCase)
            ? TransitAsync(context, OaRequestStatuses.Rejected, false, false)
            : Task.CompletedTask;

    public Task OnCompletedAsync(WorkflowBusinessLifecycleContext context) =>
        context.Action == WorkflowActions.Reject
            ? TransitAsync(context, OaRequestStatuses.Rejected, false, false)
            : TransitAsync(context, OaRequestStatuses.Approved, true, false);

    public Task OnCancelledAsync(WorkflowBusinessLifecycleContext context) =>
        TransitAsync(context, OaRequestStatuses.Canceled, false, true);

    public Task OnTerminatedAsync(WorkflowBusinessLifecycleContext context) =>
        TransitAsync(context, OaRequestStatuses.Canceled, false, true);

    private async Task<OaSupplyRequest> LoadAsync(WorkflowBusinessContext context, bool requireSubmittable)
    {
        if (!Guid.TryParse(context.BizId, out var id)) throw new UserFriendlyException("领用申请 ID 无效。");
        var row = await db.Queryable<OaSupplyRequest>()
            .Where(x => x.Id == id && x.ApplicantUserId == context.UserId)
            .FirstAsync() ?? throw new UserFriendlyException("领用申请不存在或无权操作。");
        if (context.OrganizationId.HasValue && row.OrgId != context.OrganizationId.Value)
            throw new UserFriendlyException("领用申请不属于当前组织。");
        if (requireSubmittable && row.Status is not OaRequestStatuses.Draft and not OaRequestStatuses.Rejected)
            throw new UserFriendlyException("当前领用申请状态不能提交。");
        return row;
    }

    private Task TransitAsync(WorkflowBusinessLifecycleContext context, short status, bool approved, bool canceled)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return Task.CompletedTask;
        var update = db.Updateable<OaSupplyRequest>()
            .SetColumns(x => new OaSupplyRequest
            {
                Status = status,
                WorkflowInstanceId = context.InstanceId,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id);
        if (approved) update = update.SetColumns(x => new OaSupplyRequest { ApprovedAt = context.OccurredAt });
        if (canceled) update = update.SetColumns(x => new OaSupplyRequest { CanceledAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }
}
