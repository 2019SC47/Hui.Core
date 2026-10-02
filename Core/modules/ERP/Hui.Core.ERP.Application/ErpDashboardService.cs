using Hui.Core.ERP.Entities;
using Hui.Core.System.Authorization;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.ERP;

public sealed class ErpDashboardService(
    ISqlSugarClient db,
    UserPermissionService permissionService) : ITransientDependency
{
    public async Task<ExecutiveSnapshotDto> GetExecutiveAsync(Guid orgId, Guid userId)
    {
        var now = DateTime.UtcNow;
        var purchaseStatuses = await GetPurchaseOrderStatusesAsync(orgId);
        var salesStatuses = await GetSalesOrderStatusesAsync(orgId);
        var purchaseAmounts = await GetPurchaseAmountsAsync(orgId);
        var salesAmounts = await GetSalesAmountsAsync(orgId);
        var inventory = await GetInventoryAsync(orgId);
        var canViewFinance = await permissionService.HasPermissionCodeAsync(userId, "erp.dashboard.finance.view");
        var finance = canViewFinance
            ? await GetExecutiveFinanceAsync(orgId)
            : new ExecutiveFinanceDto { CanView = false, UnavailableReason = "无财务大屏权限。" };

        var contractCount = await db.Queryable<ErpContract>().CountAsync(x => x.OrgId == orgId);
        var signedCount = await db.Queryable<ErpContract>().CountAsync(x => x.OrgId == orgId && x.Status == "SIGNED");
        var signedAmounts = await db.Queryable<ErpContract>()
            .Where(x => x.OrgId == orgId && x.Status == "SIGNED")
            .GroupBy(x => x.CurrencyCode)
            .Select(x => new DashboardCurrencyAmountDto
            {
                CurrencyCode = x.CurrencyCode,
                Amount = SqlFunc.AggregateSum(x.TotalAmount)
            }).ToListAsync();

        var projectCount = await db.Queryable<ErpProject>().CountAsync(x => x.OrgId == orgId);
        var activeProjectCount = await db.Queryable<ErpProject>().CountAsync(x => x.OrgId == orgId && x.Enabled);
        var overdueProjectCount = await db.Queryable<ErpProject>()
            .CountAsync(x => x.OrgId == orgId && x.Enabled && x.EndDate.HasValue && x.EndDate.Value < now);
        var overdueOrderCount = await db.Queryable<ErpPurchaseOrder>()
            .CountAsync(x => x.OrgId == orgId && x.ExpectedDate.HasValue && x.ExpectedDate.Value < now &&
                             (x.Status == "OPEN" || x.Status == "PARTIALLY_RECEIVED"));

        var risks = new List<DashboardRiskDto>();
        if (overdueOrderCount > 0)
            risks.Add(new DashboardRiskDto { Code = "purchase-overdue", Title = "采购交付逾期", Description = "已超过预计到货日期且仍未全部收货。", Count = overdueOrderCount });
        if (inventory.LowStockMaterialCount > 0)
            risks.Add(new DashboardRiskDto { Code = "inventory-low", Title = "库存低于安全线", Description = "可用库存低于物料安全库存。", Count = inventory.LowStockMaterialCount });
        if (overdueProjectCount > 0)
            risks.Add(new DashboardRiskDto { Code = "project-overdue", Level = "danger", Title = "项目计划逾期", Description = "启用项目已超过计划结束日期。", Count = overdueProjectCount });

        if (canViewFinance)
        {
            var overduePayableCount = await db.Queryable<ErpPayable>()
                .CountAsync(x => x.OrgId == orgId && x.Status == "OPEN" && x.DueDate.HasValue && x.DueDate.Value < now);
            if (overduePayableCount > 0)
                risks.Add(new DashboardRiskDto { Code = "payable-overdue", Level = "danger", Title = "应付逾期", Description = "存在超过到期日的未结应付。", Count = overduePayableCount });
        }

        return new ExecutiveSnapshotDto
        {
            Meta = CreateMeta(now, 45),
            Procurement = new ExecutiveProcurementDto
            {
                OrderCount = purchaseStatuses.Sum(x => x.Count),
                OpenOrderCount = purchaseStatuses.Where(x => x.Status is "OPEN" or "PARTIALLY_RECEIVED").Sum(x => x.Count),
                OrderedAmounts = purchaseAmounts.OrderedAmounts,
                ReceivedAmounts = purchaseAmounts.ReceivedAmounts,
                Statuses = purchaseStatuses
            },
            Sales = new ExecutiveSalesDto
            {
                OrderCount = salesStatuses.Sum(x => x.Count),
                OpenOrderCount = salesStatuses.Where(x => x.Status != "CLOSED" && x.Status != "CANCELED").Sum(x => x.Count),
                OrderedAmount = salesAmounts.OrderedAmount,
                DeliveredAmount = salesAmounts.DeliveredAmount,
                Statuses = salesStatuses
            },
            Inventory = inventory,
            Finance = finance,
            Receivable = new DashboardAvailabilityDto { Available = false, Reason = "ERP 当前尚未落应收事实模型。" },
            Contracts = new ExecutiveContractDto { ContractCount = contractCount, SignedCount = signedCount, SignedAmounts = signedAmounts },
            Budget = new DashboardAvailabilityDto { Available = false, Reason = "ERP 当前尚未落预算事实模型。" },
            Projects = new ExecutiveProjectDto { ProjectCount = projectCount, ActiveCount = activeProjectCount, OverdueCount = overdueProjectCount },
            Risks = risks,
            RecentEvents = await GetRecentEventsAsync(orgId)
        };
    }

    public async Task<SupplyChainSnapshotDto> GetSupplyChainAsync(Guid orgId, Guid userId)
    {
        var now = DateTime.UtcNow;
        var canViewFinance = await permissionService.HasPermissionCodeAsync(userId, "erp.dashboard.finance.view");
        var purchaseAmounts = await GetPurchaseAmountsAsync(orgId);
        var purchaseProgress = await GetPurchaseLineProgressAsync(orgId);
        var receipt = await GetReceiptAsync(orgId);

        var rfqTotal = await db.Queryable<ErpInquiry>().CountAsync(x => x.OrgId == orgId);
        var rfqPublished = await db.Queryable<ErpInquiry>().CountAsync(x => x.OrgId == orgId && x.Status == "PUBLISHED");
        var rfqOverdue = await db.Queryable<ErpInquiry>()
            .CountAsync(x => x.OrgId == orgId && x.Status == "PUBLISHED" && x.QuoteDeadlineAt.HasValue && x.QuoteDeadlineAt.Value < now);
        var quotationTotal = await db.Queryable<ErpSupplierQuotation>().CountAsync(x => x.OrgId == orgId);
        var quotationSubmitted = await db.Queryable<ErpSupplierQuotation>().CountAsync(x => x.OrgId == orgId && x.Status == "SUBMITTED");
        var orderTotal = await db.Queryable<ErpPurchaseOrder>().CountAsync(x => x.OrgId == orgId);
        var pendingOrderCount = await db.Queryable<ErpPurchaseOrder>()
            .CountAsync(x => x.OrgId == orgId && (x.Status == "OPEN" || x.Status == "PARTIALLY_RECEIVED"));
        var overdueOrderCount = await db.Queryable<ErpPurchaseOrder>()
            .CountAsync(x => x.OrgId == orgId && x.ExpectedDate.HasValue && x.ExpectedDate.Value < now &&
                             (x.Status == "OPEN" || x.Status == "PARTIALLY_RECEIVED"));

        var finance = canViewFinance
            ? await GetSupplyChainFinanceAsync(orgId)
            : new SupplyChainFinanceDto { CanView = false, UnavailableReason = "无财务大屏权限。" };
        var risks = new List<DashboardRiskDto>();
        if (rfqOverdue > 0)
            risks.Add(new DashboardRiskDto { Code = "rfq-overdue", Title = "询价截止超时", Description = "已发布询价超过报价截止时间。", Count = rfqOverdue });
        if (overdueOrderCount > 0)
            risks.Add(new DashboardRiskDto { Code = "po-overdue", Level = "danger", Title = "采购订单交付逾期", Description = "订单已超过预计到货日期且未全部收货。", Count = overdueOrderCount });

        return new SupplyChainSnapshotDto
        {
            Meta = CreateMeta(now, 30),
            Rfq = new SupplyChainRfqDto { TotalCount = rfqTotal, PublishedCount = rfqPublished, OverdueCount = rfqOverdue },
            Quotations = new SupplyChainQuotationDto { TotalCount = quotationTotal, SubmittedCount = quotationSubmitted },
            PurchaseOrders = new SupplyChainPurchaseOrderDto
            {
                TotalCount = orderTotal,
                PendingCount = pendingOrderCount,
                OverdueCount = overdueOrderCount,
                TotalLineCount = purchaseProgress.TotalLineCount,
                CompletedLineCount = purchaseProgress.CompletedLineCount,
                FulfillmentRate = purchaseProgress.FulfillmentRate,
                OrderedAmounts = purchaseAmounts.OrderedAmounts
            },
            SupplierResponses = new DashboardAvailabilityDto { Available = false, Reason = "PartnerPortal 供应商响应事实尚未落地。" },
            Asn = new DashboardAvailabilityDto { Available = false, Reason = "ASN 事实模型尚未落地。" },
            Receipts = receipt,
            Finance = finance,
            SupplierRanking = await GetSupplierRankingAsync(orgId),
            Risks = risks
        };
    }

    private Task<List<DashboardStatusCountDto>> GetPurchaseOrderStatusesAsync(Guid orgId) =>
        db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.OrgId == orgId)
            .GroupBy(x => x.Status)
            .Select(x => new DashboardStatusCountDto { Status = x.Status, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();

    private Task<List<DashboardStatusCountDto>> GetSalesOrderStatusesAsync(Guid orgId) =>
        db.Queryable<ErpSalesOrder>()
            .Where(x => x.OrgId == orgId)
            .GroupBy(x => x.Status)
            .Select(x => new DashboardStatusCountDto { Status = x.Status, Count = SqlFunc.AggregateCount(x.Id) })
            .ToListAsync();

    private async Task<(List<DashboardCurrencyAmountDto> OrderedAmounts, List<DashboardCurrencyAmountDto> ReceivedAmounts)> GetPurchaseAmountsAsync(Guid orgId)
    {
        var rows = await db.Queryable<ErpPurchaseOrderItem, ErpPurchaseOrder, ErpCurrency>((item, order, currency) =>
                new object[]
                {
                    JoinType.Inner, item.OrderId == order.Id,
                    JoinType.Inner, order.CurrencyId == currency.Id
                })
            .Where((item, order) => order.OrgId == orgId && order.Status != "CANCELED")
            .GroupBy((item, order, currency) => currency.Code)
            .Select((item, order, currency) => new
            {
                CurrencyCode = currency.Code,
                OrderedAmount = SqlFunc.AggregateSum(item.OrderedQty * item.UnitPrice),
                ReceivedAmount = SqlFunc.AggregateSum(item.ReceivedQty * item.UnitPrice)
            }).ToListAsync();
        return (
            rows.Select(x => new DashboardCurrencyAmountDto { CurrencyCode = x.CurrencyCode, Amount = x.OrderedAmount }).ToList(),
            rows.Select(x => new DashboardCurrencyAmountDto { CurrencyCode = x.CurrencyCode, Amount = x.ReceivedAmount }).ToList());
    }

    private async Task<(int TotalLineCount, int CompletedLineCount, decimal FulfillmentRate)> GetPurchaseLineProgressAsync(Guid orgId)
    {
        var totalLineCount = await db.Queryable<ErpPurchaseOrderItem, ErpPurchaseOrder>((item, order) =>
                new object[] { JoinType.Inner, item.OrderId == order.Id })
            .Where((item, order) => order.OrgId == orgId && order.Status != "CANCELED")
            .CountAsync();
        var completedLineCount = await db.Queryable<ErpPurchaseOrderItem, ErpPurchaseOrder>((item, order) =>
                new object[] { JoinType.Inner, item.OrderId == order.Id })
            .Where((item, order) => order.OrgId == orgId && order.Status != "CANCELED" && item.ReceivedQty >= item.OrderedQty)
            .CountAsync();
        var fulfillmentRate = totalLineCount == 0 ? 0 : Math.Round((decimal)completedLineCount / totalLineCount, 4);
        return (totalLineCount, completedLineCount, fulfillmentRate);
    }

    private async Task<(decimal OrderedAmount, decimal DeliveredAmount)> GetSalesAmountsAsync(Guid orgId)
    {
        var rows = await db.Queryable<ErpSalesOrderItem, ErpSalesOrder>((item, order) =>
                new object[] { JoinType.Inner, item.OrderId == order.Id })
            .Where((item, order) => order.OrgId == orgId && order.Status != "CANCELED")
            .GroupBy((item, order) => item.OrderId)
            .Select((item, order) => new
            {
                OrderedAmount = SqlFunc.AggregateSum(item.Quantity * item.UnitPrice),
                DeliveredAmount = SqlFunc.AggregateSum(item.DeliveredQuantity * item.UnitPrice)
            }).ToListAsync();
        return (rows.Sum(x => x.OrderedAmount), rows.Sum(x => x.DeliveredAmount));
    }

    private async Task<ExecutiveInventoryDto> GetInventoryAsync(Guid orgId)
    {
        var totals = await db.Queryable<ErpInventory>()
            .Where(x => x.OrgId == orgId)
            .GroupBy(x => x.OrgId)
            .Select(x => new
            {
                MaterialCount = SqlFunc.AggregateCount(x.MaterialId),
                OnHandQty = SqlFunc.AggregateSum(x.OnHandQty),
                ReservedQty = SqlFunc.AggregateSum(x.ReservedQty),
                InventoryAmount = SqlFunc.AggregateSum(x.InventoryAmount)
            }).FirstAsync();
        var lowStockCount = await db.Queryable<ErpInventory, ErpMaterial>((stock, material) =>
                new object[] { JoinType.Inner, stock.MaterialId == material.Id })
            .Where((stock, material) => stock.OrgId == orgId && material.OrgId == orgId && material.StockManaged &&
                                        stock.OnHandQty - stock.ReservedQty < material.SafetyStock)
            .CountAsync();
        return new ExecutiveInventoryDto
        {
            MaterialCount = totals?.MaterialCount ?? 0,
            OnHandQty = totals?.OnHandQty ?? 0,
            ReservedQty = totals?.ReservedQty ?? 0,
            InventoryAmount = totals?.InventoryAmount ?? 0,
            LowStockMaterialCount = lowStockCount
        };
    }

    private async Task<SupplyChainReceiptDto> GetReceiptAsync(Guid orgId)
    {
        var receiptCount = await db.Queryable<ErpGoodsReceipt>().CountAsync(x => x.OrgId == orgId);
        var lineCount = await db.Queryable<ErpGoodsReceiptItem, ErpGoodsReceipt>((item, receipt) =>
                new object[] { JoinType.Inner, item.ReceiptId == receipt.Id })
            .Where((item, receipt) => receipt.OrgId == orgId)
            .CountAsync();
        var rejectedLineCount = await db.Queryable<ErpGoodsReceiptItem, ErpGoodsReceipt>((item, receipt) =>
                new object[] { JoinType.Inner, item.ReceiptId == receipt.Id })
            .Where((item, receipt) => receipt.OrgId == orgId && item.RejectedQty > 0)
            .CountAsync();
        return new SupplyChainReceiptDto
        {
            ReceiptCount = receiptCount,
            LineCount = lineCount,
            RejectedLineCount = rejectedLineCount,
            CleanReceiptRate = lineCount == 0 ? 0 : Math.Round((decimal)(lineCount - rejectedLineCount) / lineCount, 4)
        };
    }

    private async Task<ExecutiveFinanceDto> GetExecutiveFinanceAsync(Guid orgId)
    {
        var payables = await db.Queryable<ErpPayable>()
            .Where(x => x.OrgId == orgId)
            .GroupBy(x => x.CurrencyCode)
            .Select(x => new DashboardCurrencyAmountDto
            {
                CurrencyCode = x.CurrencyCode,
                Amount = SqlFunc.AggregateSum(x.OriginalAmount + x.AdjustedAmount - x.PaidAmount)
            }).ToListAsync();
        var payments = await db.Queryable<ErpPayment>()
            .Where(x => x.OrgId == orgId && x.Status == "POSTED")
            .GroupBy(x => x.CurrencyCode)
            .Select(x => new DashboardCurrencyAmountDto
            {
                CurrencyCode = x.CurrencyCode,
                Amount = SqlFunc.AggregateSum(x.Amount)
            }).ToListAsync();
        return new ExecutiveFinanceDto { CanView = true, OutstandingPayables = payables, PaidAmounts = payments };
    }

    private async Task<SupplyChainFinanceDto> GetSupplyChainFinanceAsync(Guid orgId)
    {
        var finance = await GetExecutiveFinanceAsync(orgId);
        return new SupplyChainFinanceDto { CanView = true, OutstandingPayables = finance.OutstandingPayables, PaidAmounts = finance.PaidAmounts };
    }

    private async Task<List<SupplierRankingDto>> GetSupplierRankingAsync(Guid orgId)
    {
        var now = DateTime.UtcNow;
        var suppliers = await db.Queryable<ErpPurchaseOrder>()
            .Where(order => order.OrgId == orgId && order.Status != "CANCELED")
            .GroupBy(order => new { order.SupplierId, order.SupplierName })
            .OrderBy(order => SqlFunc.AggregateCount(order.Id), OrderByType.Desc)
            .Select(order => new SupplierRankingDto
            {
                SupplierId = order.SupplierId,
                SupplierName = order.SupplierName,
                OrderCount = SqlFunc.AggregateCount(order.Id)
            })
            .Take(8)
            .ToListAsync();
        if (suppliers.Count == 0) return suppliers;

        var supplierIds = suppliers.Select(x => x.SupplierId).ToList();
        var orderStates = await db.Queryable<ErpPurchaseOrder>()
            .Where(order => order.OrgId == orgId && supplierIds.Contains(order.SupplierId) && order.Status != "CANCELED")
            .Select(order => new { order.SupplierId, order.Status, order.ExpectedDate })
            .ToListAsync();
        var amounts = await db.Queryable<ErpPurchaseOrderItem, ErpPurchaseOrder, ErpCurrency>((item, order, currency) =>
                new object[]
                {
                    JoinType.Inner, item.OrderId == order.Id,
                    JoinType.Inner, order.CurrencyId == currency.Id
                })
            .Where((item, order, currency) => order.OrgId == orgId && supplierIds.Contains(order.SupplierId) && order.Status != "CANCELED")
            .GroupBy((item, order, currency) => new { order.SupplierId, currency.Code })
            .Select((item, order, currency) => new
            {
                order.SupplierId,
                CurrencyCode = currency.Code,
                Amount = SqlFunc.AggregateSum(item.OrderedQty * item.UnitPrice)
            })
            .ToListAsync();

        foreach (var supplier in suppliers)
        {
            var states = orderStates.Where(x => x.SupplierId == supplier.SupplierId).ToList();
            supplier.OpenOrderCount = states.Count(x => x.Status is "OPEN" or "PARTIALLY_RECEIVED");
            supplier.OverdueOrderCount = states.Count(x => x.ExpectedDate.HasValue && x.ExpectedDate.Value < now && x.Status is "OPEN" or "PARTIALLY_RECEIVED");
            supplier.OrderedAmounts = amounts.Where(x => x.SupplierId == supplier.SupplierId)
                .Select(x => new DashboardCurrencyAmountDto { CurrencyCode = x.CurrencyCode, Amount = x.Amount })
                .ToList();
        }
        return suppliers;
    }

    private async Task<List<DashboardEventDto>> GetRecentEventsAsync(Guid orgId)
    {
        var purchaseOrders = await db.Queryable<ErpPurchaseOrder>()
            .Where(x => x.OrgId == orgId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Take(4)
            .Select(x => new DashboardEventDto { Type = "purchase-order", Title = x.OrderNo, Description = x.SupplierName, OccurredAt = x.CreatedAt })
            .ToListAsync();
        var salesOrders = await db.Queryable<ErpSalesOrder>()
            .Where(x => x.OrgId == orgId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Take(4)
            .Select(x => new DashboardEventDto { Type = "sales-order", Title = x.OrderNo, Description = x.Status, OccurredAt = x.CreatedAt })
            .ToListAsync();
        var receipts = await db.Queryable<ErpGoodsReceipt>()
            .Where(x => x.OrgId == orgId)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Take(4)
            .Select(x => new DashboardEventDto { Type = "goods-receipt", Title = x.ReceiptNo, Description = x.Status, OccurredAt = x.CreatedAt })
            .ToListAsync();
        return purchaseOrders.Concat(salesOrders).Concat(receipts).OrderByDescending(x => x.OccurredAt).Take(8).ToList();
    }

    private static DashboardSnapshotMetaDto CreateMeta(DateTime now, int refreshAfterSec) => new()
    {
        GeneratedAt = now,
        DataAsOf = now,
        Timezone = "UTC",
        Period = "current",
        IsDemo = false,
        RefreshAfterSec = refreshAfterSec,
        StaleAfterSec = Math.Max(refreshAfterSec * 3, 60)
    };
}
