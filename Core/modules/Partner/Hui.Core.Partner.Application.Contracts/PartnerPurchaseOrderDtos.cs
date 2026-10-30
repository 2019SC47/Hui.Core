using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Partner;

public class PartnerPurchaseOrderQueryInput : PageRequest
{
    [StringLength(100)]
    public string? Keyword { get; set; }

    [StringLength(30)]
    public string? Status { get; set; }
}

public class PartnerPurchaseOrderListDto
{
    public Guid Id { get; set; }
    public string OrderNo { get; set; } = string.Empty;
    public string SupplierName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public Guid CurrencyId { get; set; }
    public string CurrencyCode { get; set; } = string.Empty;
    public DateTime OrderDate { get; set; }
    public DateTime? ExpectedDate { get; set; }
    public DateTime? ApprovedAt { get; set; }
}

public class PartnerPurchaseOrderDetailDto : PartnerPurchaseOrderListDto
{
    public List<PartnerPurchaseOrderItemDto> Items { get; set; } = [];
}

public class PartnerPurchaseOrderItemDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialName { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public Guid UomId { get; set; }
    public string UomName { get; set; } = string.Empty;
    public decimal OrderedQty { get; set; }
    public decimal ReceivedQty { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal TaxRate { get; set; }
    public DateTime? ExpectedDate { get; set; }
}
