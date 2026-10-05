using System.Text.Json;
using Hui.Core.ERP.Entities;
using Hui.Core.System.Dashboard;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

// ERP 采购订单的 Workflow V2 Business Binding + Lifecycle。
[ExposeServices(typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class ErpPurchaseOrderWorkflowBinding(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    IDashboardChangeNotifier dashboardNotifier,
    ErpPurchaseRequestSourcingWorkItemProvider sourcingWorkItems) :
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    private const string BizType = "erp.purchase.order";
    public static readonly string[] SubmittableStatuses = ["DRAFT", "RETURNED"];

    public bool CanHandle(string bizType) => bizType == BizType;

    public async Task ValidateBeforeStartAsync(WorkflowBusinessContext context)
    {
        var order = await GetOrderAsync(context)
            ?? throw new UserFriendlyException("采购订单不存在或无权访问。");
        if (!SubmittableStatuses.Contains(order.Status))
            throw new UserFriendlyException($"当前状态（{order.Status}）不允许提交审批。");
        if (!await db.Queryable<ErpPurchaseOrderItem>().AnyAsync(x => x.OrderId == order.Id))
            throw new UserFriendlyException("采购订单明细为空，不能提交审批。");
    }

    public async Task<WorkflowBusinessStartContext> GetStartContextAsync(WorkflowBusinessContext context)
    {
        var order = await GetOrderAsync(context) ?? throw new UserFriendlyException("采购订单不存在或无权访问。");
        var items = await db.Queryable<ErpPurchaseOrderItem>()
            .Where(x => x.OrderId == order.Id)
            .ToListAsync();
        var totalAmount = items.Sum(x => x.OrderedQty * x.UnitPrice);

        var variables = new Dictionary<string, JsonElement>
        {
            ["projectId"] = JsonSerializer.SerializeToElement(order.ProjectId),
            ["supplierId"] = JsonSerializer.SerializeToElement(order.SupplierId),
            ["currencyId"] = JsonSerializer.SerializeToElement(order.CurrencyId),
            ["itemCount"] = JsonSerializer.SerializeToElement(items.Count),
            ["totalAmount"] = JsonSerializer.SerializeToElement(totalAmount)
        };
        return new WorkflowBusinessStartContext
        {
            Title = $"{order.OrderNo} 采购订单审批",
            OrganizationId = order.OrgId,
            Variables = variables
        };
    }

    public async Task<JsonElement> GetFormDataAsync(string bizType, string bizId)
    {
        if (!Guid.TryParse(bizId, out var orderId)) return JsonSerializer.SerializeToElement(new object());
        var order = await db.Queryable<ErpPurchaseOrder>().Where(x => x.Id == orderId).FirstAsync();
        if (order == null) return JsonSerializer.SerializeToElement(new object());
        var items = await db.Queryable<ErpPurchaseOrderItem>()
            .Where(x => x.OrderId == orderId)
            .Select(x => new { x.LineNo, x.MaterialName, x.Specification, x.OrderedQty, x.UnitPrice, x.TaxRate, x.ExpectedDate, x.Remark })
            .ToListAsync();
        return JsonSerializer.SerializeToElement(new
        {
            header = new { order.ProjectId, order.SupplierId, order.SupplierName, order.OrderDate, order.ExpectedDate, order.DirectPurchaseReason },
            items
        });
    }

    public Task<Dictionary<string, JsonElement>> BuildSummaryAsync(string bizType, string bizId) =>
        throw new UserFriendlyException("ERP 采购订单摘要由实例快照承载，W2 第一批不提供运行时摘要查询。");

    public Task ApplyTaskFormPatchAsync(WorkflowBusinessFormPatchContext context) =>
        throw new UserFriendlyException("采购订单在审批节点暂无可编辑业务字段。");

    public async Task OnStartedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (!Guid.TryParse(context.BizId, out var orderId)) return;
        var statuses = SubmittableStatuses;
        var changed = await db.Updateable<ErpPurchaseOrder>()
            .SetColumns(x => new ErpPurchaseOrder { Status = "PENDING_APPROVAL", SubmittedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == orderId && statuses.Contains(x.Status))
            .ExecuteCommandAsync();
        if (changed > 0) await NotifyBothAfterCommitAsync(orderId, "erp.purchase-order.submitted");
    }

    public async Task OnReturnedAsync(WorkflowBusinessLifecycleContext context) =>
        await TransitAsync(context.BizId, "PENDING_APPROVAL", "RETURNED");

    public async Task OnCompletedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (context.Action == WorkflowActions.Reject)
        {
            await TransitAsync(context.BizId, "PENDING_APPROVAL", "REJECTED");
            return;
        }

        if (!Guid.TryParse(context.BizId, out var orderId)) return;
        var now = DateTime.UtcNow;
        var changed = await db.Updateable<ErpPurchaseOrder>()
            .SetColumns(x => new ErpPurchaseOrder { Status = "OPEN", ApprovedAt = now, UpdatedAt = now })
            .Where(x => x.Id == orderId && x.Status == "PENDING_APPROVAL")
            .ExecuteCommandAsync();
        if (changed == 0) return;

        await ApplySourceWritebackAsync(orderId);
        await NotifyBothAfterCommitAsync(orderId, "erp.purchase-order.approved");
    }

    public async Task OnCancelledAsync(WorkflowBusinessLifecycleContext context) =>
        await TransitAsync(context.BizId, "PENDING_APPROVAL", "CANCELED");

    public async Task OnTerminatedAsync(WorkflowBusinessLifecycleContext context) =>
        await TransitAsync(context.BizId, "PENDING_APPROVAL", "TERMINATED");

    private async Task TransitAsync(string bizId, string from, string to)
    {
        if (!Guid.TryParse(bizId, out var orderId)) return;
        var changed = await db.Updateable<ErpPurchaseOrder>()
            .SetColumns(x => new ErpPurchaseOrder { Status = to, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == orderId && x.Status == from)
            .ExecuteCommandAsync();
        if (changed > 0) await NotifyBothAfterCommitAsync(orderId, $"erp.purchase-order.{to.ToLowerInvariant()}");
    }

    private async Task ApplySourceWritebackAsync(Guid orderId)
    {
        var items = await db.Queryable<ErpPurchaseOrderItem>()
            .Where(x => x.OrderId == orderId).ToListAsync();
        var itemIds = items.Select(x => x.Id).ToList();
        var links = itemIds.Count == 0 ? [] : await db.Queryable<ErpPurchaseOrderItemLink>()
            .Where(x => itemIds.Contains(x.TargetItemId)).ToListAsync();

        var requestQty = new Dictionary<Guid, decimal>();
        foreach (var item in items.Where(x => x.SourceRequestItemId.HasValue))
            requestQty[item.SourceRequestItemId!.Value] = requestQty.GetValueOrDefault(item.SourceRequestItemId.Value) + item.OrderedQty;
        foreach (var link in links)
            requestQty[link.SourceRequestItemId] = requestQty.GetValueOrDefault(link.SourceRequestItemId) + link.RelatedQty;

        var requestItemIds = requestQty.Keys.ToList();
        var affectedRequestIds = requestItemIds.Count == 0
            ? []
            : await db.Queryable<ErpPurchaseRequestItem>()
                .Where(x => requestItemIds.Contains(x.Id))
                .Select(x => x.RequestId)
                .Distinct()
                .ToListAsync();

        foreach (var allocation in requestQty)
        {
            var affected = await db.Updateable<ErpPurchaseRequestItem>()
                .SetColumns(x => new ErpPurchaseRequestItem { OrderedQty = x.OrderedQty + allocation.Value })
                .Where(x => x.Id == allocation.Key && x.OrderedQty + allocation.Value <= x.Quantity)
                .ExecuteCommandAsync();
            if (affected == 0)
                throw new UserFriendlyException("请购来源可下单数量已变化，请刷新采购订单后重新提交。");
        }

        var quotationQty = items.Where(x => x.QuotationItemId.HasValue)
            .GroupBy(x => x.QuotationItemId!.Value)
            .ToDictionary(x => x.Key, x => x.Sum(item => item.OrderedQty));
        var quotationItemIds = quotationQty.Keys.ToList();
        var quotationItems = quotationItemIds.Count == 0 ? [] : await db.Queryable<ErpSupplierQuotationItem>()
            .Where(x => quotationItemIds.Contains(x.Id)).ToListAsync();
        var quotationItemMap = quotationItems.ToDictionary(x => x.Id);
        var quotationIds = quotationItems.Select(x => x.QuotationId).Distinct().ToList();
        var quotationHeaders = quotationIds.Count == 0 ? [] : await db.Queryable<ErpSupplierQuotation>()
            .Where(x => quotationIds.Contains(x.Id)).ToListAsync();
        var quotationMap = quotationHeaders.ToDictionary(x => x.Id);
        var inquiryIds = quotationHeaders.Select(x => x.InquiryId).Distinct().ToList();
        var awardCommands = inquiryIds.Count == 0 ? [] : await db.Queryable<ErpInquiryAwardCommand>()
            .Where(x => inquiryIds.Contains(x.InquiryId)).ToListAsync();
        var latestAwardRevisionMap = awardCommands.GroupBy(x => x.InquiryId)
            .ToDictionary(x => x.Key, x => x.Max(y => y.ResultRevision));
        var awards = latestAwardRevisionMap.Count == 0 ? [] : await db.Queryable<ErpInquiryAward>()
            .Where(x => inquiryIds.Contains(x.InquiryId)).ToListAsync();
        var currentAwardMap = awards
            .Where(x => latestAwardRevisionMap.TryGetValue(x.InquiryId, out var revision) && x.AwardRevision == revision)
            .ToDictionary(x => x.QuotationItemId);
        foreach (var allocation in quotationQty)
        {
            if (!quotationItemMap.TryGetValue(allocation.Key, out var quotationItem) ||
                !quotationMap.TryGetValue(quotationItem.QuotationId, out var quotation))
                throw new UserFriendlyException("报价来源已失效，请刷新采购订单后重新提交。");
            var quantityLimit = quotationItem.Quantity;
            if (latestAwardRevisionMap.ContainsKey(quotation.InquiryId))
            {
                if (!currentAwardMap.TryGetValue(allocation.Key, out var award))
                    throw new UserFriendlyException("报价来源已不在当前定标结果中。");
                quantityLimit = Math.Min(quantityLimit, award.AwardedQty);
            }
            var affected = await db.Updateable<ErpSupplierQuotationItem>()
                .SetColumns(x => new ErpSupplierQuotationItem { OrderedQty = x.OrderedQty + allocation.Value })
                .Where(x => x.Id == allocation.Key && x.OrderedQty + allocation.Value <= quantityLimit)
                .ExecuteCommandAsync();
            if (affected == 0)
                throw new UserFriendlyException("报价来源可下单数量已变化，请刷新采购订单后重新提交。");
        }
        await sourcingWorkItems.SyncRequestsAsync(affectedRequestIds);
    }
    private async Task NotifyBothAfterCommitAsync(Guid orderId, string topic)
    {
        var orgId = await db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.Id == orderId)
            .Select(x => x.OrgId)
            .FirstAsync();
        if (orgId == Guid.Empty) return;

        unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
            orgId, DashboardScreenCodes.Executive, topic, cancellationToken));
        unitOfWork.OnCommitted(cancellationToken => dashboardNotifier.NotifyAsync(
            orgId, DashboardScreenCodes.SupplyChain, topic, cancellationToken));
    }

    private async Task<ErpPurchaseOrder?> GetOrderAsync(WorkflowBusinessContext context)
    {
        if (!Guid.TryParse(context.BizId, out var orderId)) return null;
        var order = await db.Queryable<ErpPurchaseOrder>().Where(x => x.Id == orderId).FirstAsync();
        if (order == null || (context.OrganizationId.HasValue && order.OrgId != context.OrganizationId)) return null;
        return order;
    }
}
