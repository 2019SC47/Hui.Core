using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.ERP.Admin;

public sealed class ErpStockQuery : PageRequest
{
    public Guid? WarehouseId { get; set; }
    public Guid? MaterialId { get; set; }
    public string? Status { get; set; }
}

public sealed class CreateErpGoodsReceiptInput
{
    public Guid PurchaseOrderId { get; set; }
    public Guid WarehouseId { get; set; }
    public DateTime ReceiptDate { get; set; }
    [MinLength(1), MaxLength(500)] public List<ErpGoodsReceiptLineInput> Items { get; set; } = [];
}

public sealed class ErpGoodsReceiptLineInput
{
    public Guid OrderItemId { get; set; }
    public decimal ArrivedQty { get; set; }
    public decimal AcceptedQty { get; set; }
    public decimal RejectedQty { get; set; }
}

public sealed class CreateErpStockReceiptInput
{
    public Guid GoodsReceiptId { get; set; }
    [MinLength(1), MaxLength(500)] public List<ErpStockReceiptLineInput> Items { get; set; } = [];
}

public sealed class ErpStockReceiptLineInput
{
    public Guid SourceItemId { get; set; }
    public decimal Quantity { get; set; }
}

public sealed class PostErpStockDocumentInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class ErpStockDocumentDto
{
    public Guid Id { get; set; }
    public string DocumentNo { get; set; } = string.Empty;
    public Guid SourceId { get; set; }
    public string WarehouseCode { get; set; } = string.Empty;
    public string WarehouseName { get; set; } = string.Empty;
    public Guid WarehouseId { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<ErpStockLineDto> Items { get; set; } = [];
}

public sealed class ErpStockLineDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid SourceItemId { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public decimal ArrivedQty { get; set; }
    public decimal AcceptedQty { get; set; }
    public decimal RejectedQty { get; set; }
    public decimal StockedQty { get; set; }
    public decimal Quantity { get; set; }
    public decimal UnitCost { get; set; }
    public decimal Amount { get; set; }
}

public sealed class ErpInventoryDto
{
    public Guid WarehouseId { get; set; }
    public string WarehouseCode { get; set; } = string.Empty;
    public string WarehouseName { get; set; } = string.Empty;
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public decimal OnHandQty { get; set; }
    public decimal ReservedQty { get; set; }
    public decimal AvailableQty { get; set; }
    public decimal InventoryAmount { get; set; }
    public int Revision { get; set; }
}

public sealed class ErpInventoryFlowDto
{
    public Guid Id { get; set; }
    public Guid WarehouseId { get; set; }
    public string WarehouseCode { get; set; } = string.Empty;
    public string WarehouseName { get; set; } = string.Empty;
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public string FlowType { get; set; } = string.Empty;
    public Guid SourceId { get; set; }
    public Guid SourceItemId { get; set; }
    public decimal Quantity { get; set; }
    public decimal Amount { get; set; }
    public decimal QtyAfter { get; set; }
    public decimal AmountAfter { get; set; }
    public DateTime PostedAt { get; set; }
}
