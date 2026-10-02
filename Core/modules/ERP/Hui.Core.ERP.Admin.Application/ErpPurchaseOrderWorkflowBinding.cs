using System.Text.Json;
using Hui.Core.ERP.Entities;
using Hui.Core.System.Entities;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

// ERP 采购订单的 Workflow V2 Business Binding + Lifecycle。
[ExposeServices(typeof(IWorkflowBusinessBinding), typeof(IWorkflowBusinessLifecycleHandler))]
public sealed class ErpPurchaseOrderWorkflowBinding(ISqlSugarClient db) :
    IWorkflowBusinessBinding,
    IWorkflowBusinessLifecycleHandler,
    ITransientDependency
{
    private const string BizType = "erp.purchase.order";
    public static readonly string[] SubmittableStatuses = ["DRAFT", "RETURNED"];

    public bool CanHandle(string bizType) => bizType == BizType;

    public Task ValidateBeforeStartAsync(WorkflowBusinessContext context) => Task.CompletedTask;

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
            ["totalQuantity"] = JsonSerializer.SerializeToElement(items.Sum(x => x.OrderedQty)),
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
        await db.Updateable<ErpPurchaseOrder>()
            .SetColumns(x => new ErpPurchaseOrder { Status = "PENDING_APPROVAL", SubmittedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == orderId && statuses.Contains(x.Status))
            .ExecuteCommandAsync();
    }

    public async Task OnReturnedAsync(WorkflowBusinessLifecycleContext context) =>
        await TransitAsync(context.BizId, "PENDING_APPROVAL", "RETURNED");

    public async Task OnCompletedAsync(WorkflowBusinessLifecycleContext context)
    {
        if (context.Action == WorkflowActions.Reject)
        {
            await TransitAsync(context.BizId, "PENDING_APPROVAL", "REJECTED");
        }
        else
        {
            if (!Guid.TryParse(context.BizId, out var orderId)) return;
            var now = DateTime.UtcNow;
            await db.Updateable<ErpPurchaseOrder>()
                .SetColumns(x => new ErpPurchaseOrder { Status = "OPEN", ApprovedAt = now, UpdatedAt = now })
                .Where(x => x.Id == orderId && x.Status == "PENDING_APPROVAL")
                .ExecuteCommandAsync();

            // 关键业务闭环：激活单据流转关系，锁定请购单已购数量
            await db.Updateable<ErpDocumentRelation>()
                .SetColumns(x => new ErpDocumentRelation { EffectiveAt = now })
                .Where(x => x.TargetDocumentType == "PURCHASE_ORDER" && x.TargetDocumentId == orderId && x.VoidedAt == null && x.EffectiveAt == null)
                .ExecuteCommandAsync();
        }
    }

    public async Task OnCancelledAsync(WorkflowBusinessLifecycleContext context) =>
        await TransitAsync(context.BizId, "PENDING_APPROVAL", "CANCELED");

    public async Task OnTerminatedAsync(WorkflowBusinessLifecycleContext context) =>
        await TransitAsync(context.BizId, "PENDING_APPROVAL", "TERMINATED");

    private async Task TransitAsync(string bizId, string from, string to)
    {
        if (!Guid.TryParse(bizId, out var orderId)) return;
        await db.Updateable<ErpPurchaseOrder>()
            .SetColumns(x => new ErpPurchaseOrder { Status = to, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == orderId && x.Status == from)
            .ExecuteCommandAsync();
    }

    private async Task<ErpPurchaseOrder?> GetOrderAsync(WorkflowBusinessContext context)
    {
        if (!Guid.TryParse(context.BizId, out var orderId)) return null;
        var order = await db.Queryable<ErpPurchaseOrder>().Where(x => x.Id == orderId).FirstAsync();
        if (order == null || (context.OrganizationId.HasValue && order.OrgId != context.OrganizationId)) return null;
        return order;
    }
}
