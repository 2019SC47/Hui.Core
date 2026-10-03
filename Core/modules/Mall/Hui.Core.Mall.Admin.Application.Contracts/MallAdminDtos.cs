using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;
using Hui.Core.Mall;

namespace Hui.Core.Mall.Admin;

public sealed class SaveMallCategoryInput
{
    public Guid? Id { get; set; }
    public Guid? ParentId { get; set; }
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [StringLength(255)] public string? Icon { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class SaveMallIpInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [StringLength(1024)] public string? Cover { get; set; }
    public string? Description { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class MallProductAdminQuery : PageRequest
{
    public Guid? CategoryId { get; set; }
    public Guid? IpId { get; set; }
    public short? Status { get; set; }
    public string? Keyword { get; set; }
}

public sealed class SaveMallProductInput
{
    public Guid? Id { get; set; }
    public Guid CategoryId { get; set; }
    public Guid? IpId { get; set; }
    [Required, StringLength(200)] public string Name { get; set; } = string.Empty;
    [StringLength(300)] public string? Subtitle { get; set; }
    [StringLength(1024)] public string? Cover { get; set; }
    public string? DetailContent { get; set; }
    public short SaleType { get; set; }
    public short Status { get; set; }
    public bool IsRecommend { get; set; }
    public bool IsNew { get; set; }
    public int Sort { get; set; }
}

public sealed class SaveMallSkuInput
{
    public Guid? Id { get; set; }
    public Guid ProductId { get; set; }
    [Required, StringLength(200)] public string SkuName { get; set; } = string.Empty;
    public string? SpecValuesJson { get; set; }
    [Range(0, 999999999)] public decimal Price { get; set; }
    public decimal? OriginalPrice { get; set; }
    [Range(0, int.MaxValue)] public int Stock { get; set; }
    public decimal? DepositAmount { get; set; }
    public decimal? FinalAmount { get; set; }
    public DateTime? FinalPayStart { get; set; }
    public DateTime? FinalPayEnd { get; set; }
    public bool Enabled { get; set; } = true;
    public int Sort { get; set; }
}

public sealed class MallOrderAdminQuery : PageRequest
{
    public string? OrderNo { get; set; }
    public Guid? UserId { get; set; }
    public short? OrderStatus { get; set; }
    public short? PaymentStatus { get; set; }
}

public sealed class ConfirmMallPaymentInput
{
    [Required] public string Stage { get; set; } = MallPaymentStages.Full;
    [Required, StringLength(30)] public string Provider { get; set; } = "manual";
    [StringLength(100)] public string? TransactionNo { get; set; }
    [Range(0.01, 999999999)] public decimal Amount { get; set; }
}

public sealed class ShipMallOrderInput
{
    public Guid? DeliveryCompanyId { get; set; }
    [StringLength(100)] public string? Company { get; set; }
    [Required, StringLength(100)] public string TrackingNo { get; set; } = string.Empty;
}

public sealed class SaveMallCountryInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(10)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [StringLength(20)] public string? PhoneCode { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class SaveMallRegionInput
{
    public Guid? Id { get; set; }
    public Guid CountryId { get; set; }
    public Guid? ParentId { get; set; }
    [Required, StringLength(30)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class ImportMallRegionsInput
{
    public Guid CountryId { get; set; }
    [Required, MinLength(1)] public List<ImportMallRegionItemInput> Items { get; set; } = [];
}

public sealed class ImportMallRegionItemInput
{
    [Required, StringLength(30)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [StringLength(30)] public string? ParentCode { get; set; }
    [Range(1, 3)] public short Level { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class ImportMallRegionsResult
{
    public int Total { get; set; }
    public int Inserted { get; set; }
    public int Updated { get; set; }
}

public sealed class SaveMallDeliveryCompanyInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(30)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(100)] public string Name { get; set; } = string.Empty;
    [StringLength(500)] public string? Website { get; set; }
    [StringLength(1000)] public string? TrackingUrlTemplate { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class MallAfterSaleAdminQuery : PageRequest
{
    public string? OrderNo { get; set; }
    public Guid? UserId { get; set; }
    public short? Type { get; set; }
    public short? Status { get; set; }
}

public sealed class HandleMallAfterSaleInput
{
    [StringLength(500)] public string? Remark { get; set; }
}

