using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Mall;

public sealed class MallProductQuery : PageRequest
{
    public Guid? CategoryId { get; set; }
    public Guid? IpId { get; set; }
    public string? Keyword { get; set; }
    public bool? Recommend { get; set; }
}

public sealed class MallCategoryDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Icon { get; set; }
    public int Sort { get; set; }
}

public sealed class MallIpDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public string? Description { get; set; }
}

public class MallProductDto
{
    public Guid Id { get; set; }
    public Guid CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public Guid? IpId { get; set; }
    public string? IpName { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Subtitle { get; set; }
    public string? Cover { get; set; }
    public short SaleType { get; set; }
    public decimal MinPrice { get; set; }
    public decimal MinMemberPrice { get; set; }
    public decimal MemberDiscountRate { get; set; } = 1m;
    public decimal? MinDepositAmount { get; set; }
    public int SoldCount { get; set; }
    public bool IsRecommend { get; set; }
    public bool IsNew { get; set; }
    public bool Favorited { get; set; }
}

public sealed class MallProductDetailDto : MallProductDto
{
    public string? DetailContent { get; set; }
    public List<MallSkuDto> Skus { get; set; } = [];
}

public sealed class MallSkuDto
{
    public Guid Id { get; set; }
    public string SkuName { get; set; } = string.Empty;
    public string? SpecValuesJson { get; set; }
    public decimal Price { get; set; }
    public decimal MemberPrice { get; set; }
    public decimal MemberDiscountRate { get; set; } = 1m;
    public decimal? OriginalPrice { get; set; }
    public int AvailableStock { get; set; }
    public int SoldCount { get; set; }
    public decimal? DepositAmount { get; set; }
    public decimal? FinalAmount { get; set; }
    public DateTime? FinalPayStart { get; set; }
    public DateTime? FinalPayEnd { get; set; }
}

public sealed class SaveMallCartInput
{
    public Guid SkuId { get; set; }
    [Range(1, 999)] public int Quantity { get; set; } = 1;
}

public sealed class MallCartDto
{
    public Guid Id { get; set; }
    public Guid ProductId { get; set; }
    public Guid SkuId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string SkuName { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public decimal Price { get; set; }
    public decimal MemberPrice { get; set; }
    public decimal MemberDiscountRate { get; set; } = 1m;
    public int Quantity { get; set; }
    public int AvailableStock { get; set; }
    public short SaleType { get; set; }
    public decimal? DepositAmount { get; set; }
}

public class SaveMallAddressInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(100)] public string ReceiverName { get; set; } = string.Empty;
    [Required, StringLength(30)] public string Phone { get; set; } = string.Empty;
    public Guid? CountryId { get; set; }
    public Guid? ProvinceRegionId { get; set; }
    public Guid? CityRegionId { get; set; }
    public Guid? DistrictRegionId { get; set; }
    [StringLength(100)] public string? Province { get; set; }
    [StringLength(100)] public string? City { get; set; }
    [StringLength(100)] public string? District { get; set; }
    [Required, StringLength(300)] public string Detail { get; set; } = string.Empty;
    [StringLength(20)] public string? PostalCode { get; set; }
    public bool IsDefault { get; set; }
}

public sealed class MallAddressDto
{
    public Guid Id { get; set; }
    public string ReceiverName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public Guid? CountryId { get; set; }
    public string? Country { get; set; }
    public Guid? ProvinceRegionId { get; set; }
    public Guid? CityRegionId { get; set; }
    public Guid? DistrictRegionId { get; set; }
    public string Province { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string? District { get; set; }
    public string Detail { get; set; } = string.Empty;
    public string? PostalCode { get; set; }
    public bool IsDefault { get; set; }
}

public sealed class CreateMallOrderInput
{
    public Guid AddressId { get; set; }
    [StringLength(500)] public string? Remark { get; set; }
    [MinLength(1)] public List<CreateMallOrderItemInput> Items { get; set; } = [];
}

public sealed class PreviewMallOrderInput
{
    [MinLength(1)] public List<CreateMallOrderItemInput> Items { get; set; } = [];
}

public sealed class CreateMallOrderItemInput
{
    public Guid SkuId { get; set; }
    [Range(1, 999)] public int Quantity { get; set; }
}

public sealed class MallOrderQuery : PageRequest
{
    public short? Status { get; set; }
}

public class MallOrderDto
{
    public Guid Id { get; set; }
    public string OrderNo { get; set; } = string.Empty;
    public decimal OriginalAmount { get; set; }
    public decimal MemberDiscountAmount { get; set; }
    public string MemberLevel { get; set; } = "normal";
    public decimal MemberDiscountRate { get; set; } = 1m;
    public decimal TotalAmount { get; set; }
    public decimal PayableAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal RefundedAmount { get; set; }
    public short OrderStatus { get; set; }
    public short PaymentStatus { get; set; }
    public short PreorderStatus { get; set; }
    public DateTime? ExpireAt { get; set; }
    public DateTime? FinalPayStartAt { get; set; }
    public DateTime? FinalPayEndAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ShippedAt { get; set; }
    public short? AfterSaleType { get; set; }
    public Guid? AfterSaleId { get; set; }

    public short? AfterSaleStatus { get; set; }
    public List<MallOrderItemDto> Items { get; set; } = [];
}

public sealed class MallOrderDetailDto : MallOrderDto
{
    public string ReceiverName { get; set; } = string.Empty;
    public string ReceiverPhone { get; set; } = string.Empty;
    public string ReceiverAddress { get; set; } = string.Empty;
    public string? Remark { get; set; }
    public MallDeliveryDto? Delivery { get; set; }
}

public sealed class MallOrderItemDto
{
    public Guid ProductId { get; set; }
    public Guid SkuId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string SkuName { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public string? SpecJson { get; set; }
    public decimal OriginalUnitPrice { get; set; }
    public decimal PayUnitPrice { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal? DepositAmount { get; set; }
    public decimal? FinalAmount { get; set; }
    public int Quantity { get; set; }
    public decimal TotalAmount { get; set; }
}

public sealed class MallDeliveryDto
{
    public Guid? DeliveryCompanyId { get; set; }
    public string Company { get; set; } = string.Empty;
    public string TrackingNo { get; set; } = string.Empty;
    public DateTime ShippedAt { get; set; }
}

public sealed class MallCountryDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? PhoneCode { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class MallRegionDto
{
    public Guid Id { get; set; }
    public Guid CountryId { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public short Level { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class MallDeliveryCompanyDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Website { get; set; }
    public string? TrackingUrlTemplate { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class ToggleMallFavoriteDto
{
    public bool Active { get; set; }
}

public sealed class MallOrderPreviewDto
{
    public string MemberLevel { get; set; } = "normal";
    public decimal MemberDiscountRate { get; set; } = 1m;
    public decimal OriginalAmount { get; set; }
    public decimal MemberDiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PayableAmount { get; set; }
    public short SaleType { get; set; }
    public DateTime? FinalPayStartAt { get; set; }
    public DateTime? FinalPayEndAt { get; set; }
    public List<MallOrderPreviewItemDto> Items { get; set; } = [];
}

public sealed class MallOrderPreviewItemDto
{
    public Guid ProductId { get; set; }
    public Guid SkuId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string SkuName { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public string? SpecJson { get; set; }
    public decimal OriginalUnitPrice { get; set; }
    public decimal PayUnitPrice { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal? DepositAmount { get; set; }
    public decimal? FinalAmount { get; set; }
    public int Quantity { get; set; }
    public int AvailableStock { get; set; }
    public decimal TotalAmount { get; set; }
}

public sealed class MallAfterSaleQuery : PageRequest
{
    public short? Status { get; set; }
}

public sealed class CreateMallAfterSaleInput
{
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}

public class MallAfterSaleDto
{
    public Guid Id { get; set; }
    public string AfterSaleNo { get; set; } = string.Empty;
    public Guid OrderId { get; set; }
    public string OrderNo { get; set; } = string.Empty;
    public short OrderStatus { get; set; }
    public Guid UserId { get; set; }
    public short Type { get; set; }
    public short Status { get; set; }
    public string Reason { get; set; } = string.Empty;
    public decimal RefundAmount { get; set; }
    public string? FirstItemName { get; set; }
    public string? FirstItemCover { get; set; }
    public int ItemCount { get; set; }
    public int TotalQuantity { get; set; }
    public string? AdminRemark { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? HandledAt { get; set; }
    public DateTime? RefundedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
}

public sealed class MallAfterSaleDetailDto : MallAfterSaleDto
{
    public List<MallRefundDto> Refunds { get; set; } = [];
}

public sealed class MallRefundDto
{
    public Guid Id { get; set; }
    public string Provider { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? TransactionNo { get; set; }
    public DateTime RefundedAt { get; set; }
}

