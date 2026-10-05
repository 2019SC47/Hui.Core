using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.ERP.Admin;

public sealed class ErpSalesQuery : PageRequest
{
    public Guid? CustomerId { get; set; }
    public Guid? WarehouseId { get; set; }
    public string? Status { get; set; }
}

public sealed class CreateErpSalesOrderInput
{
    public Guid CustomerId { get; set; }
    public Guid? ProjectId { get; set; }
    public DateTime OrderDate { get; set; }
    [MinLength(1), MaxLength(500)] public List<ErpSalesOrderLineInput> Items { get; set; } = [];
}

public sealed class ErpSalesOrderLineInput
{
    public Guid MaterialId { get; set; }
    public Guid UomId { get; set; }
    public decimal Quantity { get; set; }
    public decimal UnitPrice { get; set; }
}

public sealed class CreateErpDeliveryInput
{
    public Guid SalesOrderId { get; set; }
    public Guid WarehouseId { get; set; }
    [MinLength(1), MaxLength(500)] public List<ErpDeliveryLineInput> Items { get; set; } = [];
}

public sealed class ErpDeliveryLineInput
{
    public Guid SalesOrderItemId { get; set; }
    public decimal Quantity { get; set; }
}

public sealed class PostErpDeliveryInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class ErpSalesOrderDto
{
    public Guid Id { get; set; }
    public string OrderNo { get; set; } = string.Empty;
    public Guid CustomerId { get; set; }
    public string CustomerCode { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public Guid? ProjectId { get; set; }
    public string? ProjectNo { get; set; }
    public string? ProjectName { get; set; }
    public DateTime OrderDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<ErpSalesOrderLineDto> Items { get; set; } = [];
}

public sealed class ErpSalesOrderLineDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public Guid UomId { get; set; }
    public string UomCode { get; set; } = string.Empty;
    public string UomName { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public decimal DeliveredQty { get; set; }
    public decimal UnitPrice { get; set; }
}

public sealed class ErpDeliveryDto
{
    public Guid Id { get; set; }
    public string DeliveryNo { get; set; } = string.Empty;
    public Guid SalesOrderId { get; set; }
    public Guid WarehouseId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string WarehouseCode { get; set; } = string.Empty;
    public string WarehouseName { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? PostedAt { get; set; }
    public List<ErpDeliveryLineDto> Items { get; set; } = [];
}

public sealed class ErpDeliveryLineDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid SalesOrderItemId { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
}
