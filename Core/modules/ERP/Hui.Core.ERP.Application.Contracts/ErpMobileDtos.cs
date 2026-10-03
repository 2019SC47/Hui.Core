using Hui.Core.Paging;

namespace Hui.Core.ERP;

public sealed class ErpMobileInventoryQuery : PageRequest
{
    public Guid WarehouseId { get; set; }
    public string? Keyword { get; set; }
}

public sealed class ErpMobileGoodsReceiptQuery : PageRequest
{
    public Guid? WarehouseId { get; set; }
    public string? Status { get; set; }
}

public sealed class ErpMobileWarehouseDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Address { get; set; }
}

public sealed class ErpMobileMaterialDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public string? Model { get; set; }
    public string UomCode { get; set; } = string.Empty;
    public string UomName { get; set; } = string.Empty;
    public bool StockManaged { get; set; }
}

public sealed class ErpMobileInventoryDto
{
    public Guid WarehouseId { get; set; }
    public string WarehouseCode { get; set; } = string.Empty;
    public string WarehouseName { get; set; } = string.Empty;
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public string UomCode { get; set; } = string.Empty;
    public string UomName { get; set; } = string.Empty;
    public decimal OnHandQty { get; set; }
    public decimal ReservedQty { get; set; }
    public decimal AvailableQty { get; set; }
    public decimal InventoryAmount { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class ErpMobileGoodsReceiptDto
{
    public Guid Id { get; set; }
    public string ReceiptNo { get; set; } = string.Empty;
    public Guid PurchaseOrderId { get; set; }
    public string OrderNo { get; set; } = string.Empty;
    public Guid WarehouseId { get; set; }
    public string WarehouseCode { get; set; } = string.Empty;
    public string WarehouseName { get; set; } = string.Empty;
    public DateTime ReceiptDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<ErpMobileGoodsReceiptLineDto> Items { get; set; } = [];
}

public sealed class ErpMobileGoodsReceiptLineDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid OrderItemId { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public decimal ArrivedQty { get; set; }
    public decimal AcceptedQty { get; set; }
    public decimal RejectedQty { get; set; }
    public decimal StockedQty { get; set; }
}
