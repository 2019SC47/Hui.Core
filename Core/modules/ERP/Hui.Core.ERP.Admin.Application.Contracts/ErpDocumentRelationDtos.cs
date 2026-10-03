using System.ComponentModel.DataAnnotations;

namespace Hui.Core.ERP.Admin;

public static class ErpDocumentTypes
{
    public const string PurchaseRequest = "PURCHASE_REQUEST";
    public const string Inquiry = "INQUIRY";
    public const string SupplierQuotation = "SUPPLIER_QUOTATION";
    public const string PurchaseOrder = "PURCHASE_ORDER";
    public const string GoodsReceipt = "GOODS_RECEIPT";
    public const string StockReceipt = "STOCK_RECEIPT";
    public const string SalesOrder = "SALES_ORDER";
    public const string Delivery = "DELIVERY";
    public const string StockTransfer = "STOCK_TRANSFER";
    public const string Payable = "PAYABLE";
    public const string PaymentRequest = "PAYMENT_REQUEST";
    public const string Payment = "PAYMENT";
    public const string Contract = "CONTRACT";
    public const string InventoryFlow = "INVENTORY_FLOW";
}

public static class ErpRelationDirections
{
    public const string Upstream = "upstream";
    public const string Downstream = "downstream";
    public const string Both = "both";
}

public sealed class ErpDocumentRelationQuery
{
    public string Direction { get; set; } = ErpRelationDirections.Both;

    [Range(1, 5)]
    public int Depth { get; set; } = 3;

    [Range(20, 1000)]
    public int MaxNodes { get; set; } = 300;

    public bool IncludePlanned { get; set; } = true;
    public bool IncludeVoided { get; set; }
    public bool IncludeLedger { get; set; }
}

public sealed class ErpDocumentRelationGraphDto
{
    public ErpDocumentRelationNodeDto Root { get; set; } = new();
    public List<ErpDocumentRelationNodeDto> Nodes { get; set; } = [];
    public List<ErpDocumentRelationEdgeDto> Edges { get; set; } = [];
    public List<ErpDocumentRelationGroupDto> Groups { get; set; } = [];
    public bool Truncated { get; set; }
    public int MaxDepth { get; set; }
}

public sealed class ErpDocumentRelationNodeDto
{
    public string Type { get; set; } = string.Empty;
    public Guid Id { get; set; }
    public string DocumentNo { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Title { get; set; }
    public DateTime? DocumentDate { get; set; }
    public int Level { get; set; }
    public List<string> Directions { get; set; } = [];
    public string? Route { get; set; }
}

public sealed class ErpDocumentRelationEdgeDto
{
    public string SourceType { get; set; } = string.Empty;
    public Guid SourceId { get; set; }
    public string SourceDocumentNo { get; set; } = string.Empty;
    public string? SourceNodeType { get; set; }
    public Guid? SourceNodeId { get; set; }
    public int? SourceLineNo { get; set; }
    public string TargetType { get; set; } = string.Empty;
    public Guid TargetId { get; set; }
    public string TargetDocumentNo { get; set; } = string.Empty;
    public string? TargetNodeType { get; set; }
    public Guid? TargetNodeId { get; set; }
    public int? TargetLineNo { get; set; }
    public string LinkType { get; set; } = string.Empty;
    public decimal? RelatedQty { get; set; }
    public decimal? RelatedAmount { get; set; }
    public Guid? CurrencyId { get; set; }
    public string State { get; set; } = "EFFECTIVE";
    public string Origin { get; set; } = "DIRECT";
}

public sealed class ErpDocumentRelationGroupDto
{
    public string Direction { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public int Count { get; set; }
}

public sealed class ErpConversionRuleDto
{
    public string Code { get; set; } = string.Empty;
    public string SourceType { get; set; } = string.Empty;
    public string TargetType { get; set; } = string.Empty;
    public string SourceMode { get; set; } = string.Empty;
    public bool AllowPush { get; set; }
    public bool AllowPull { get; set; }
    public bool AllowSplit { get; set; }
    public bool AllowMerge { get; set; }
    public string QuantityControl { get; set; } = string.Empty;
    public int Sort { get; set; }
}
