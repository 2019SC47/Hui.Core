using Hui.Core.ERP.Entities;
using Hui.Core.System.Security;
using Hui.Core.Workflow;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP.Admin;

[ExposeServices(typeof(IWorkItemReconcileProvider), typeof(ErpPurchaseRequestSourcingWorkItemProvider))]
public sealed class ErpPurchaseRequestSourcingWorkItemProvider(
    ISqlSugarClient db,
    IWorkItemProjectionWriter writer) : IWorkItemReconcileProvider, ITransientDependency
{
    public string Source => WorkItemSources.ErpPurchaseRequestSourcing;

    public async Task SyncRequestsAsync(IReadOnlyCollection<Guid> requestIds, CancellationToken cancellationToken = default)
    {
        if (requestIds.Count == 0) return;
        var inputs = await BuildInputsAsync(requestIds, cancellationToken);
        await writer.UpsertManyAsync(inputs);
        var activeIds = inputs.Select(x => x.SourceItemId).ToHashSet(StringComparer.Ordinal);
        var closeIds = requestIds.Select(x => x.ToString()).Where(x => !activeIds.Contains(x)).ToList();
        await writer.CloseManyAsync(Source, closeIds);
    }

    public async Task<WorkItemReconcileResult> ReconcileAsync(
        WorkItemReconcileContext context,
        CancellationToken cancellationToken = default)
    {
        var requestIds = await db.Queryable<ErpPurchaseRequestItem, ErpPurchaseRequest>((item, request) => item.RequestId == request.Id)
            .Where((item, request) => request.Status == "APPROVED" && item.OrderedQty < item.Quantity)
            .Select((item, request) => request.Id)
            .Distinct()
            .ToListAsync(cancellationToken);
        var inputs = await BuildInputsAsync(requestIds, cancellationToken);
        foreach (var input in inputs) input.ObservedAt = context.OccurredAt;
        await writer.UpsertManyAsync(inputs);
        return new WorkItemReconcileResult
        {
            Source = Source,
            ScannedCount = requestIds.Count,
            UpsertedCount = inputs.Count,
            ActiveSourceItemIds = inputs.Select(x => x.SourceItemId).ToList()
        };
    }

    private async Task<List<WorkItemProjectionInput>> BuildInputsAsync(
        IReadOnlyCollection<Guid> requestIds,
        CancellationToken cancellationToken)
    {
        if (requestIds.Count == 0) return [];
        var headers = await db.Queryable<ErpPurchaseRequest>()
            .Where(x => requestIds.Contains(x.Id) && x.Status == "APPROVED")
            .ToListAsync(cancellationToken);
        var headerIds = headers.Select(x => x.Id).ToList();
        var items = headerIds.Count == 0
            ? []
            : await db.Queryable<ErpPurchaseRequestItem>()
                .Where(x => headerIds.Contains(x.RequestId) && x.OrderedQty < x.Quantity)
                .ToListAsync(cancellationToken);
        var itemMap = items.GroupBy(x => x.RequestId).ToDictionary(x => x.Key, x => x.ToList());
        var now = DateTime.UtcNow;
        return headers.Where(x => itemMap.ContainsKey(x.Id)).Select(header =>
        {
            var pendingItems = itemMap[header.Id];
            var dueAt = pendingItems.Min(x => x.RequiredDate);
            var remainingQuantity = pendingItems.Sum(x => x.Quantity - x.OrderedQty);
            return new WorkItemProjectionInput
            {
                Source = Source,
                SourceItemId = header.Id.ToString(),
                OrgId = header.OrgId,
                BusinessSystemCode = "erp",
                RequiredPermissionCode = "erp.purchase.request",
                BizType = "erp.purchase.request",
                BizId = header.Id.ToString(),
                ContextType = "erp.purchase.request",
                ContextId = header.Id.ToString(),
                ContextCode = header.RequestNo,
                ContextName = header.RequestNo,
                Kind = WorkItemKinds.Task,
                Title = $"{header.RequestNo} 待采购处理",
                Summary = $"{pendingItems.Count} 条明细待采购，剩余数量 {remainingQuantity}",
                ActionLabel = "待采购处理",
                Actions =
                [
                    new WorkItemActionDto
                    {
                        Code = WorkItemActionCodes.ErpPurchaseRequestOpen,
                        Label = "采购处理",
                        Behavior = WorkItemActionBehaviors.Navigate,
                        IsPrimary = true,
                        RequiredPermissionCode = "erp.purchase.request"
                    }
                ],
                Priority = dueAt < now ? "urgent" : dueAt <= now.AddDays(3) ? "high" : "normal",
                SourceRevision = header.Revision,
                DueAt = dueAt,
                CreatedAt = header.CreatedAt,
                Assignments =
                [
                    new WorkItemAssignmentInput
                    {
                        AssigneeType = WorkItemAssigneeTypes.FixedRole,
                        AssigneeCode = FixedRoleCodes.Purchaser,
                        OrgId = header.OrgId,
                        HandleMode = WorkItemHandleModes.Claimable
                    }
                ]
            };
        }).ToList();
    }
}
