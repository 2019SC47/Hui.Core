using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.ERP.Admin;

public sealed class ErpStockTransferQuery : PageRequest
{
    public Guid? FromWarehouseId { get; set; }
    public Guid? ToWarehouseId { get; set; }
    public string? Status { get; set; }
}

public sealed class CreateErpStockTransferInput
{
    public Guid FromWarehouseId { get; set; }
    public Guid ToWarehouseId { get; set; }
    [MaxLength(500)] public string? Remark { get; set; }
    [MinLength(1), MaxLength(500)] public List<ErpStockTransferLineInput> Items { get; set; } = [];
}

public sealed class ErpStockTransferLineInput
{
    public Guid MaterialId { get; set; }
    public decimal Quantity { get; set; }
}

public sealed class PostErpStockTransferInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class CancelErpStockTransferInput
{
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class ErpStockTransferDto
{
    public Guid Id { get; set; }
    public string TransferNo { get; set; } = string.Empty;
    public Guid FromWarehouseId { get; set; }
    public Guid ToWarehouseId { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public string? Remark { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? PostedAt { get; set; }
    public List<ErpStockTransferLineDto> Items { get; set; } = [];
}

public sealed class ErpStockTransferLineDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid MaterialId { get; set; }
    public decimal Quantity { get; set; }
}
