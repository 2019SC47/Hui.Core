using SqlSugar;

namespace Hui.Core.Mall.Entities;

[SugarTable("mall_category")]
public class MallCategory
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "parent_id", IsNullable = true)] public Guid? ParentId { get; set; }
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "icon", IsNullable = true)] public string? Icon { get; set; }
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("mall_ip")]
public class MallIp
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "cover", IsNullable = true)] public string? Cover { get; set; }
    [SugarColumn(ColumnName = "description", IsNullable = true)] public string? Description { get; set; }
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("mall_product")]
public class MallProduct
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "category_id")] public Guid CategoryId { get; set; }
    [SugarColumn(ColumnName = "ip_id", IsNullable = true)] public Guid? IpId { get; set; }
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "subtitle", IsNullable = true)] public string? Subtitle { get; set; }
    [SugarColumn(ColumnName = "cover", IsNullable = true)] public string? Cover { get; set; }
    [SugarColumn(ColumnName = "detail_content", IsNullable = true)] public string? DetailContent { get; set; }
    [SugarColumn(ColumnName = "sale_type")] public short SaleType { get; set; }
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "is_recommend")] public bool IsRecommend { get; set; }
    [SugarColumn(ColumnName = "is_new")] public bool IsNew { get; set; }
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("mall_sku")]
public class MallSku
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "product_id")] public Guid ProductId { get; set; }
    [SugarColumn(ColumnName = "sku_name")] public string SkuName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "spec_values_json", IsNullable = true)] public string? SpecValuesJson { get; set; }
    [SugarColumn(ColumnName = "price")] public decimal Price { get; set; }
    [SugarColumn(ColumnName = "original_price", IsNullable = true)] public decimal? OriginalPrice { get; set; }
    [SugarColumn(ColumnName = "stock")] public int Stock { get; set; }
    [SugarColumn(ColumnName = "locked_stock")] public int LockedStock { get; set; }
    [SugarColumn(ColumnName = "sold_count")] public int SoldCount { get; set; }
    [SugarColumn(ColumnName = "deposit_amount", IsNullable = true)] public decimal? DepositAmount { get; set; }
    [SugarColumn(ColumnName = "final_amount", IsNullable = true)] public decimal? FinalAmount { get; set; }
    [SugarColumn(ColumnName = "final_pay_start", IsNullable = true)] public DateTime? FinalPayStart { get; set; }
    [SugarColumn(ColumnName = "final_pay_end", IsNullable = true)] public DateTime? FinalPayEnd { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("mall_cart")]
public class MallCart
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "sku_id")] public Guid SkuId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public int Quantity { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("mall_favorite")]
public class MallFavorite
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "product_id")] public Guid ProductId { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("mall_address")]
public class MallAddress
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "receiver_name")] public string ReceiverName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "phone")] public string Phone { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "country_id", IsNullable = true)] public Guid? CountryId { get; set; }
    [SugarColumn(ColumnName = "country", IsNullable = true)] public string? Country { get; set; }
    [SugarColumn(ColumnName = "province_region_id", IsNullable = true)] public Guid? ProvinceRegionId { get; set; }
    [SugarColumn(ColumnName = "city_region_id", IsNullable = true)] public Guid? CityRegionId { get; set; }
    [SugarColumn(ColumnName = "district_region_id", IsNullable = true)] public Guid? DistrictRegionId { get; set; }
    [SugarColumn(ColumnName = "province")] public string Province { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "city")] public string City { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "district", IsNullable = true)] public string? District { get; set; }
    [SugarColumn(ColumnName = "detail")] public string Detail { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "postal_code", IsNullable = true)] public string? PostalCode { get; set; }
    [SugarColumn(ColumnName = "is_default")] public bool IsDefault { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("mall_order")]
public class MallOrder
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "order_no")] public string OrderNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "address_id", IsNullable = true)] public Guid? AddressId { get; set; }
    [SugarColumn(ColumnName = "receiver_name")] public string ReceiverName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "receiver_phone")] public string ReceiverPhone { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "receiver_address")] public string ReceiverAddress { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "original_amount")] public decimal OriginalAmount { get; set; }
    [SugarColumn(ColumnName = "member_discount_amount")] public decimal MemberDiscountAmount { get; set; }
    [SugarColumn(ColumnName = "member_level")] public string MemberLevel { get; set; } = "normal";
    [SugarColumn(ColumnName = "member_discount_rate")] public decimal MemberDiscountRate { get; set; } = 1m;
    [SugarColumn(ColumnName = "total_amount")] public decimal TotalAmount { get; set; }
    [SugarColumn(ColumnName = "payable_amount")] public decimal PayableAmount { get; set; }
    [SugarColumn(ColumnName = "paid_amount")] public decimal PaidAmount { get; set; }
    [SugarColumn(ColumnName = "refunded_amount")] public decimal RefundedAmount { get; set; }
    [SugarColumn(ColumnName = "order_status")] public short OrderStatus { get; set; }
    [SugarColumn(ColumnName = "payment_status")] public short PaymentStatus { get; set; }
    [SugarColumn(ColumnName = "preorder_status")] public short PreorderStatus { get; set; }
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
    [SugarColumn(ColumnName = "expire_at", IsNullable = true)] public DateTime? ExpireAt { get; set; }
    [SugarColumn(ColumnName = "final_pay_start_at", IsNullable = true)] public DateTime? FinalPayStartAt { get; set; }
    [SugarColumn(ColumnName = "final_pay_end_at", IsNullable = true)] public DateTime? FinalPayEndAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "paid_at", IsNullable = true)] public DateTime? PaidAt { get; set; }
    [SugarColumn(ColumnName = "shipped_at", IsNullable = true)] public DateTime? ShippedAt { get; set; }
    [SugarColumn(ColumnName = "completed_at", IsNullable = true)] public DateTime? CompletedAt { get; set; }
    [SugarColumn(ColumnName = "canceled_at", IsNullable = true)] public DateTime? CanceledAt { get; set; }
}

[SugarTable("mall_order_item")]
public class MallOrderItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "order_id")] public Guid OrderId { get; set; }
    [SugarColumn(ColumnName = "product_id")] public Guid ProductId { get; set; }
    [SugarColumn(ColumnName = "sku_id")] public Guid SkuId { get; set; }
    [SugarColumn(ColumnName = "product_name")] public string ProductName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "sku_name")] public string SkuName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "cover", IsNullable = true)] public string? Cover { get; set; }
    [SugarColumn(ColumnName = "spec_json", IsNullable = true)] public string? SpecJson { get; set; }
    [SugarColumn(ColumnName = "original_unit_price")] public decimal OriginalUnitPrice { get; set; }
    [SugarColumn(ColumnName = "pay_unit_price")] public decimal PayUnitPrice { get; set; }
    [SugarColumn(ColumnName = "discount_amount")] public decimal DiscountAmount { get; set; }
    [SugarColumn(ColumnName = "unit_price")] public decimal UnitPrice { get; set; }
    [SugarColumn(ColumnName = "deposit_amount", IsNullable = true)] public decimal? DepositAmount { get; set; }
    [SugarColumn(ColumnName = "final_amount", IsNullable = true)] public decimal? FinalAmount { get; set; }
    [SugarColumn(ColumnName = "quantity")] public int Quantity { get; set; }
    [SugarColumn(ColumnName = "total_amount")] public decimal TotalAmount { get; set; }
}

[SugarTable("mall_payment")]
public class MallPayment
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "order_id")] public Guid OrderId { get; set; }
    [SugarColumn(ColumnName = "stage")] public string Stage { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "provider")] public string Provider { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "transaction_no", IsNullable = true)] public string? TransactionNo { get; set; }
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "paid_at", IsNullable = true)] public DateTime? PaidAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("mall_delivery")]
public class MallDelivery
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "order_id")] public Guid OrderId { get; set; }
    [SugarColumn(ColumnName = "delivery_company_id", IsNullable = true)] public Guid? DeliveryCompanyId { get; set; }
    [SugarColumn(ColumnName = "company")] public string Company { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "tracking_no")] public string TrackingNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "shipped_at")] public DateTime ShippedAt { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
}

[SugarTable("mall_after_sale")]
public class MallAfterSale
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "after_sale_no")] public string AfterSaleNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "order_id")] public Guid OrderId { get; set; }
    [SugarColumn(ColumnName = "user_id")] public Guid UserId { get; set; }
    [SugarColumn(ColumnName = "type")] public short Type { get; set; }
    [SugarColumn(ColumnName = "status")] public short Status { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "refund_amount")] public decimal RefundAmount { get; set; }
    [SugarColumn(ColumnName = "admin_remark", IsNullable = true)] public string? AdminRemark { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "handled_at", IsNullable = true)] public DateTime? HandledAt { get; set; }
    [SugarColumn(ColumnName = "refunded_at", IsNullable = true)] public DateTime? RefundedAt { get; set; }
    [SugarColumn(ColumnName = "canceled_at", IsNullable = true)] public DateTime? CanceledAt { get; set; }
}

[SugarTable("mall_refund")]
public class MallRefund
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "after_sale_id")] public Guid AfterSaleId { get; set; }
    [SugarColumn(ColumnName = "order_id")] public Guid OrderId { get; set; }
    [SugarColumn(ColumnName = "payment_id")] public Guid PaymentId { get; set; }
    [SugarColumn(ColumnName = "provider")] public string Provider { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "amount")] public decimal Amount { get; set; }
    [SugarColumn(ColumnName = "transaction_no", IsNullable = true)] public string? TransactionNo { get; set; }
    [SugarColumn(ColumnName = "refunded_at")] public DateTime RefundedAt { get; set; }
}

[SugarTable("mall_country")]
public class MallCountry
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "phone_code", IsNullable = true)] public string? PhoneCode { get; set; }
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("mall_region")]
public class MallRegion
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "country_id")] public Guid CountryId { get; set; }
    [SugarColumn(ColumnName = "parent_id", IsNullable = true)] public Guid? ParentId { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "level")] public short Level { get; set; }
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("mall_delivery_company")]
public class MallDeliveryCompany
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "code")] public string Code { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "name")] public string Name { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "website", IsNullable = true)] public string? Website { get; set; }
    [SugarColumn(ColumnName = "tracking_url_template", IsNullable = true)] public string? TrackingUrlTemplate { get; set; }
    [SugarColumn(ColumnName = "sort")] public int Sort { get; set; }
    [SugarColumn(ColumnName = "enabled")] public bool Enabled { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

