namespace Hui.Core.ERP;

public sealed class DashboardSnapshotMetaDto
{
    public DateTime GeneratedAt { get; set; }
    public DateTime DataAsOf { get; set; }
    public string Timezone { get; set; } = "UTC";
    public string Period { get; set; } = "current";
    public bool IsDemo { get; set; }
    public int RefreshAfterSec { get; set; }
    public int StaleAfterSec { get; set; }
}

public sealed class DashboardAvailabilityDto
{
    public bool Available { get; set; }
    public string? Reason { get; set; }
}

public sealed class DashboardCurrencyAmountDto
{
    public string CurrencyCode { get; set; } = string.Empty;
    public decimal Amount { get; set; }
}

public sealed class DashboardStatusCountDto
{
    public string Status { get; set; } = string.Empty;
    public int Count { get; set; }
}

public sealed class DashboardRiskDto
{
    public string Code { get; set; } = string.Empty;
    public string Level { get; set; } = "warning";
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int Count { get; set; }
}

public sealed class DashboardEventDto
{
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime OccurredAt { get; set; }
}

public sealed class ExecutiveSnapshotDto
{
    public DashboardSnapshotMetaDto Meta { get; set; } = new();
    public ExecutiveProcurementDto Procurement { get; set; } = new();
    public ExecutiveSalesDto Sales { get; set; } = new();
    public ExecutiveInventoryDto Inventory { get; set; } = new();
    public ExecutiveFinanceDto Finance { get; set; } = new();
    public DashboardAvailabilityDto Receivable { get; set; } = new();
    public ExecutiveContractDto Contracts { get; set; } = new();
    public DashboardAvailabilityDto Budget { get; set; } = new();
    public ExecutiveProjectDto Projects { get; set; } = new();
    public List<DashboardRiskDto> Risks { get; set; } = [];
    public List<DashboardEventDto> RecentEvents { get; set; } = [];
}

public sealed class ExecutiveProcurementDto
{
    public int OrderCount { get; set; }
    public int OpenOrderCount { get; set; }
    public List<DashboardCurrencyAmountDto> OrderedAmounts { get; set; } = [];
    public List<DashboardCurrencyAmountDto> ReceivedAmounts { get; set; } = [];
    public List<DashboardStatusCountDto> Statuses { get; set; } = [];
}

public sealed class ExecutiveSalesDto
{
    public int OrderCount { get; set; }
    public int OpenOrderCount { get; set; }
    public decimal OrderedAmount { get; set; }
    public decimal DeliveredAmount { get; set; }
    public List<DashboardStatusCountDto> Statuses { get; set; } = [];
}

public sealed class ExecutiveInventoryDto
{
    public int MaterialCount { get; set; }
    public decimal OnHandQty { get; set; }
    public decimal ReservedQty { get; set; }
    public decimal InventoryAmount { get; set; }
    public int LowStockMaterialCount { get; set; }
}

public sealed class ExecutiveFinanceDto
{
    public bool CanView { get; set; }
    public string? UnavailableReason { get; set; }
    public List<DashboardCurrencyAmountDto> OutstandingPayables { get; set; } = [];
    public List<DashboardCurrencyAmountDto> PaidAmounts { get; set; } = [];
}

public sealed class ExecutiveContractDto
{
    public int ContractCount { get; set; }
    public int SignedCount { get; set; }
    public List<DashboardCurrencyAmountDto> SignedAmounts { get; set; } = [];
}

public sealed class ExecutiveProjectDto
{
    public int ProjectCount { get; set; }
    public int ActiveCount { get; set; }
    public int OverdueCount { get; set; }
}

public sealed class SupplyChainSnapshotDto
{
    public DashboardSnapshotMetaDto Meta { get; set; } = new();
    public SupplyChainRfqDto Rfq { get; set; } = new();
    public SupplyChainQuotationDto Quotations { get; set; } = new();
    public SupplyChainPurchaseOrderDto PurchaseOrders { get; set; } = new();
    public DashboardAvailabilityDto SupplierResponses { get; set; } = new();
    public DashboardAvailabilityDto Asn { get; set; } = new();
    public SupplyChainReceiptDto Receipts { get; set; } = new();
    public SupplyChainFinanceDto Finance { get; set; } = new();
    public List<SupplierRankingDto> SupplierRanking { get; set; } = [];
    public List<DashboardRiskDto> Risks { get; set; } = [];
}

public sealed class SupplyChainRfqDto
{
    public int TotalCount { get; set; }
    public int PublishedCount { get; set; }
    public int OverdueCount { get; set; }
}

public sealed class SupplyChainQuotationDto
{
    public int TotalCount { get; set; }
    public int SubmittedCount { get; set; }
}

public sealed class SupplyChainPurchaseOrderDto
{
    public int TotalCount { get; set; }
    public int PendingCount { get; set; }
    public int OverdueCount { get; set; }
    public int TotalLineCount { get; set; }
    public int CompletedLineCount { get; set; }
    public decimal FulfillmentRate { get; set; }
    public List<DashboardCurrencyAmountDto> OrderedAmounts { get; set; } = [];
}

public sealed class SupplyChainReceiptDto
{
    public int ReceiptCount { get; set; }
    public int LineCount { get; set; }
    public int RejectedLineCount { get; set; }
    public decimal CleanReceiptRate { get; set; }
}

public sealed class SupplyChainFinanceDto
{
    public bool CanView { get; set; }
    public string? UnavailableReason { get; set; }
    public List<DashboardCurrencyAmountDto> OutstandingPayables { get; set; } = [];
    public List<DashboardCurrencyAmountDto> PaidAmounts { get; set; } = [];
}

public sealed class SupplierRankingDto
{
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public int OrderCount { get; set; }
    public int OpenOrderCount { get; set; }
    public int OverdueOrderCount { get; set; }
    public List<DashboardCurrencyAmountDto> OrderedAmounts { get; set; } = [];
}
