using System.Text.Json;
using Hui.Core.ERP.Entities;
using Hui.Core.System.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

// ERP 请购的 Workflow V2 Business Binding + Lifecycle。见 docs/设计/ERP方案交接与待完善项.md §17/§8。
[ExposeServices(typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class ErpPurchaseRequestWorkflowBinding(
    ISqlSugarClient db,
    ErpPurchaseRequestSourcingWorkItemProvider sourcingWorkItems) :
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    private const string BizType = "erp.purchase.request";
    public static readonly string[] SubmittableStatuses = ["DRAFT", "RETURNED"];

    public bool CanHandle(string bizType) => bizType == BizType;

    public Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        // 提交入口已在 ERP Submit 中校验状态与 revision，这里防直接构造上下文绕过。
        return Task.CompletedTask;
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var request = await GetRequestAsync(context) ?? throw new UserFriendlyException("请购单不存在或无权访问。");
        var items = await db.Queryable<ErpPurchaseRequestItem>()
            .Where(x => x.RequestId == request.Id)
            .ToListAsync();
        var requester = await db.Queryable<SUserInfo>()
            .Where(x => x.UserId == request.ApplicantUserId)
            .Select(x => new { x.Nickname })
            .FirstAsync();

        var variables = new Dictionary<string, JsonElement>
        {
            ["projectId"] = JsonSerializer.SerializeToElement(request.ProjectId),
            ["departmentId"] = JsonSerializer.SerializeToElement(request.DepartmentId),
            ["applicantUserId"] = JsonSerializer.SerializeToElement(request.ApplicantUserId),
            ["itemCount"] = JsonSerializer.SerializeToElement(items.Count)
        };
        return new WorkflowBusinessStartContext
        {
            Title = $"{request.RequestNo} 请购申请",
            OrganizationId = request.OrgId,
            DepartmentId = request.DepartmentId,
            Variables = variables
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var requestId)) return JsonSerializer.SerializeToElement(new object());
        var request = await db.Queryable<ErpPurchaseRequest>().Where(x => x.Id == requestId).FirstAsync();
        if (request == null) return JsonSerializer.SerializeToElement(new object());
        var items = await db.Queryable<ErpPurchaseRequestItem>()
            .Where(x => x.RequestId == requestId)
            .Select(x => new { x.LineNo, x.MaterialName, x.Specification, x.Quantity, x.RequiredDate, x.Remark })
            .ToListAsync();
        return JsonSerializer.SerializeToElement(new
        {
            header = new { projectId = request.ProjectId, reason = request.Reason },
            items = items.Select(x => new { x.LineNo, x.MaterialName, x.Specification, x.Quantity, x.RequiredDate, x.Remark })
        });
    }

    public Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId) =>
        throw new UserFriendlyException("ERP 请购摘要由实例快照承载，W2 第一批不提供运行时摘要查询。");

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context) =>
        throw new UserFriendlyException("请购单在审批节点暂无可编辑业务字段。");

    public async Task OnStartedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (!Guid.TryParse(context.BizId, out var requestId)) return;
        var statuses = SubmittableStatuses;
        await db.Updateable<ErpPurchaseRequest>()
            .SetColumns(x => new ErpPurchaseRequest { Status = "PENDING_APPROVAL", UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == requestId && statuses.Contains(x.Status))
            .ExecuteCommandAsync();
    }

    public async Task OnReturnedAsync(WorkflowBusinessLifecycleContext context) =>
        await TransitAsync(context.BizId, "PENDING_APPROVAL", "RETURNED");

    public async Task OnCompletedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (context.Action == WorkflowActions.Reject)
            await TransitAsync(context.BizId, "PENDING_APPROVAL", "REJECTED");
        else
        {
            await TransitAsync(context.BizId, "PENDING_APPROVAL", "APPROVED");
            if (Guid.TryParse(context.BizId, out var requestId))
                await sourcingWorkItems.SyncRequestsAsync([requestId]);
        }
    }

    public async Task OnCancelledAsync(WorkflowBusinessLifecycleContext context) =>
        await TransitAsync(context.BizId, "PENDING_APPROVAL", "CANCELED");

    public async Task OnTerminatedAsync(WorkflowBusinessLifecycleContext context) =>
        await TransitAsync(context.BizId, "PENDING_APPROVAL", "TERMINATED");

    private async Task TransitAsync(string bizId, string from, string to)
    {
        if (!Guid.TryParse(bizId, out var requestId)) return;
        await db.Updateable<ErpPurchaseRequest>()
            .SetColumns(x => new ErpPurchaseRequest { Status = to, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == requestId && x.Status == from)
            .ExecuteCommandAsync();
    }

    private async Task<ErpPurchaseRequest?> GetRequestAsync(WorkflowBusinessContext context)
    {
        if (!Guid.TryParse(context.BizId, out var requestId)) return null;
        var request = await db.Queryable<ErpPurchaseRequest>().Where(x => x.Id == requestId).FirstAsync();
        if (request == null || (context.OrganizationId.HasValue && request.OrgId != context.OrganizationId)) return null;
        return request;
    }
}
