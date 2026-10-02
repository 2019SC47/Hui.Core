using System.Text.Json;
using Hui.Core.ERP.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

[ExposeServices(typeof(IWorkflowBusinessContractProvider), typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class ErpPaymentRequestWorkflowBinding(ISqlSugarClient db) :
    IWorkflowBusinessContractProvider,
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    public const string BizType = "erp.payment.request";

    public bool CanHandle(string bizType) => bizType == BizType;

    public WorkflowBusinessContract GetContract(string bizType) => new()
    {
        BizType = BizType,
        ContractVersion = "1",
        Fields =
        [
            new() { Key = "supplierId", Label = "供应商", DataType = WorkflowDataTypes.Guid },
            new() { Key = "currencyCode", Label = "币种", DataType = WorkflowDataTypes.String },
            new() { Key = "totalAmount", Label = "申请金额", DataType = WorkflowDataTypes.Decimal },
            new() { Key = "items.amount", Label = "应付申请金额", DataType = WorkflowDataTypes.Decimal, Collection = true }
        ],
        Variables =
        [
            new() { Key = "supplierId", Label = "供应商", DataType = WorkflowDataTypes.Guid },
            new() { Key = "totalAmount", Label = "申请金额", DataType = WorkflowDataTypes.Decimal },
            new() { Key = "itemCount", Label = "明细行数", DataType = WorkflowDataTypes.Number }
        ],
        SummaryFields =
        [
            new() { Key = "documentNo", Label = "付款申请号" },
            new() { Key = "supplierName", Label = "供应商" },
            new() { Key = "totalAmount", Label = "申请金额" }
        ]
    };

    public async Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        var request = await GetRequestAsync(context)
            ?? throw new UserFriendlyException("付款申请不存在或无权访问。");
        if (request.Status is not ("DRAFT" or "RETURNED" or "REJECTED"))
            throw new UserFriendlyException("当前付款申请状态不能提交审批。");
        await ValidateAvailableAsync(request);
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var request = await GetRequestAsync(context)
            ?? throw new UserFriendlyException("付款申请不存在或无权访问。");
        var itemCount = await db.Queryable<ErpPaymentRequestItem>().CountAsync(x => x.RequestId == request.Id);
        return new WorkflowBusinessStartContext
        {
            Title = $"{request.DocumentNo} 付款申请",
            OrganizationId = request.OrgId,
            Variables = new Dictionary<string, JsonElement>
            {
                ["supplierId"] = JsonSerializer.SerializeToElement(request.SupplierId),
                ["totalAmount"] = JsonSerializer.SerializeToElement(request.TotalAmount),
                ["itemCount"] = JsonSerializer.SerializeToElement(itemCount)
            }
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("付款申请 ID 无效。");
        var request = await db.Queryable<ErpPaymentRequest>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("付款申请不存在。");
        var items = await db.Queryable<ErpPaymentRequestItem>()
            .Where(x => x.RequestId == id)
            .OrderBy(x => x.LineNo)
            .Select(x => new { x.PayableId, x.Amount })
            .ToListAsync();
        return JsonSerializer.SerializeToElement(new
        {
            supplierId = request.SupplierId,
            currencyCode = request.CurrencyCode,
            totalAmount = request.TotalAmount,
            items
        });
    }

    public async Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var id)) throw new UserFriendlyException("付款申请 ID 无效。");
        var row = await db.Queryable<ErpPaymentRequest, ErpSupplier>((request, supplier) =>
                new object[] { JoinType.Inner, request.SupplierId == supplier.Id })
            .Where((request, supplier) => request.Id == id)
            .Select((request, supplier) => new { request.DocumentNo, request.TotalAmount, SupplierName = supplier.Name })
            .FirstAsync() ?? throw new UserFriendlyException("付款申请不存在。");
        return new()
        {
            ["documentNo"] = JsonSerializer.SerializeToElement(row.DocumentNo),
            ["supplierName"] = JsonSerializer.SerializeToElement(row.SupplierName),
            ["totalAmount"] = JsonSerializer.SerializeToElement(row.TotalAmount)
        };
    }

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context) =>
        throw new UserFriendlyException("付款申请在审批节点不允许直接修改业务字段。");

    public async Task OnStartedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return;
        var request = await db.Queryable<ErpPaymentRequest>().Where(x => x.Id == id).FirstAsync()
            ?? throw new UserFriendlyException("付款申请不存在。");
        if (request.Status is not ("DRAFT" or "RETURNED" or "REJECTED"))
            throw new UserFriendlyException("付款申请已被其他人提交或状态已变化，请刷新后重试。");
        var changed = await db.Updateable<ErpPaymentRequest>()
            .SetColumns(x => new ErpPaymentRequest
            {
                Status = "PENDING_APPROVAL",
                WorkflowInstanceId = context.InstanceId,
                SubmittedAt = context.OccurredAt,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id && x.Revision == request.Revision &&
                        (x.Status == "DRAFT" || x.Status == "RETURNED" || x.Status == "REJECTED"))
            .ExecuteCommandAsync();
        if (changed == 0) throw new UserFriendlyException("付款申请已被其他人提交或修改，请刷新后重试。");
        await ReserveAsync(request);
    }

    public async Task OnReturnedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (string.Equals(context.Action, "returnToStarter", StringComparison.OrdinalIgnoreCase))
            await ReleaseAndTransitAsync(context, "RETURNED");
    }

    public async Task OnCompletedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (context.Action == WorkflowActions.Reject)
        {
            await ReleaseAndTransitAsync(context, "REJECTED");
            return;
        }
        await TransitAsync(context, "APPROVED", true);
    }

    public Task OnCancelledAsync(WorkflowBusinessLifecycleContext context) =>
        ReleaseAndTransitAsync(context, "CANCELED");

    public Task OnTerminatedAsync(WorkflowBusinessLifecycleContext context) =>
        ReleaseAndTransitAsync(context, "TERMINATED");

    private async Task<ErpPaymentRequest?> GetRequestAsync(WorkflowBusinessContext context)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return null;
        return await db.Queryable<ErpPaymentRequest>()
            .Where(x => x.Id == id && (!context.OrganizationId.HasValue || x.OrgId == context.OrganizationId.Value))
            .FirstAsync();
    }

    private async Task ValidateAvailableAsync(ErpPaymentRequest request)
    {
        var items = await db.Queryable<ErpPaymentRequestItem>().Where(x => x.RequestId == request.Id).ToListAsync();
        if (items.Count == 0) throw new UserFriendlyException("付款申请明细为空。");
        var payableIds = items.Select(x => x.PayableId).ToList();
        var payables = await db.Queryable<ErpPayable>()
            .Where(x => x.OrgId == request.OrgId && payableIds.Contains(x.Id))
            .ToListAsync();
        if (payables.Count != items.Count) throw new UserFriendlyException("付款申请包含无效应付记录。");
        var amountMap = items.ToDictionary(x => x.PayableId, x => x.Amount);
        foreach (var payable in payables)
        {
            if (payable.SupplierId != request.SupplierId || payable.CurrencyCode != request.CurrencyCode || payable.Status != "OPEN")
                throw new UserFriendlyException("付款申请的应付来源已变化，请重新编辑。");
            var available = payable.OriginalAmount + payable.AdjustedAmount - payable.PaidAmount - payable.ReservedPaymentAmount;
            if (amountMap[payable.Id] > available)
                throw new UserFriendlyException("付款申请金额超过应付当前可申请余额。");
        }
    }

    private async Task ReserveAsync(ErpPaymentRequest request)
    {
        var items = await db.Queryable<ErpPaymentRequestItem>().Where(x => x.RequestId == request.Id).ToListAsync();
        var payableIds = items.Select(x => x.PayableId).ToList();
        var payables = await db.Queryable<ErpPayable>()
            .Where(x => x.OrgId == request.OrgId && payableIds.Contains(x.Id))
            .OrderBy(x => x.Id)
            .TranLock(DbLockType.Wait)
            .ToListAsync();
        if (payables.Count != items.Count) throw new UserFriendlyException("付款申请包含无效应付记录。");
        var amountMap = items.ToDictionary(x => x.PayableId, x => x.Amount);
        var now = DateTime.UtcNow;
        foreach (var payable in payables)
        {
            var amount = amountMap[payable.Id];
            var available = payable.OriginalAmount + payable.AdjustedAmount - payable.PaidAmount - payable.ReservedPaymentAmount;
            if (payable.Status != "OPEN" || payable.SupplierId != request.SupplierId ||
                payable.CurrencyCode != request.CurrencyCode || amount > available)
                throw new UserFriendlyException("付款申请金额超过应付当前可申请余额。");
            payable.ReservedPaymentAmount += amount;
            payable.Revision++;
            payable.UpdatedAt = now;
        }
        await db.Updateable(payables)
            .UpdateColumns(x => new { x.ReservedPaymentAmount, x.Revision, x.UpdatedAt })
            .ExecuteCommandAsync();
    }

    private async Task ReleaseAndTransitAsync(WorkflowBusinessLifecycleContext context, string status)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return;
        var request = await db.Queryable<ErpPaymentRequest>().Where(x => x.Id == id).FirstAsync();
        if (request == null || request.Status != "PENDING_APPROVAL") return;
        var items = await db.Queryable<ErpPaymentRequestItem>().Where(x => x.RequestId == id).ToListAsync();
        var payableIds = items.Select(x => x.PayableId).ToList();
        var payables = await db.Queryable<ErpPayable>()
            .Where(x => x.OrgId == request.OrgId && payableIds.Contains(x.Id))
            .OrderBy(x => x.Id)
            .TranLock(DbLockType.Wait)
            .ToListAsync();
        var amountMap = items.ToDictionary(x => x.PayableId, x => x.Amount);
        foreach (var payable in payables)
        {
            if (!amountMap.TryGetValue(payable.Id, out var amount)) continue;
            payable.ReservedPaymentAmount = Math.Max(0, payable.ReservedPaymentAmount - amount);
            payable.Revision++;
            payable.UpdatedAt = context.OccurredAt;
        }
        if (payables.Count > 0)
            await db.Updateable(payables)
                .UpdateColumns(x => new { x.ReservedPaymentAmount, x.Revision, x.UpdatedAt })
                .ExecuteCommandAsync();
        await TransitAsync(context, status, false);
    }

    private Task TransitAsync(WorkflowBusinessLifecycleContext context, string status, bool approved)
    {
        if (!Guid.TryParse(context.BizId, out var id)) return Task.CompletedTask;
        var update = db.Updateable<ErpPaymentRequest>()
            .SetColumns(x => new ErpPaymentRequest
            {
                Status = status,
                WorkflowInstanceId = context.InstanceId,
                Revision = x.Revision + 1,
                UpdatedAt = context.OccurredAt
            })
            .Where(x => x.Id == id && x.Status == "PENDING_APPROVAL");
        if (approved) update = update.SetColumns(x => new ErpPaymentRequest { ApprovedAt = context.OccurredAt });
        return update.ExecuteCommandAsync();
    }
}
