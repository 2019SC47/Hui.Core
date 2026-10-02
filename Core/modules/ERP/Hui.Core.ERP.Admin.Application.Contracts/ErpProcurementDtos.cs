using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.ERP.Admin;

public sealed class ErpDocumentQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? Status { get; set; }
}

public sealed class ErpDocumentListDto
{
    public Guid Id { get; set; }
    public string DocumentNo { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public Guid? ProjectId { get; set; }
    // 报价 / 订单单据带供应商，请购 / 询价单据留空。
    public Guid? SupplierId { get; set; }
    public string? SupplierName { get; set; }
    public DateTime CreatedAt { get; set; }
    public int Revision { get; set; }
}

public sealed class ErpRequestSourceCandidateDto
{
    public Guid RequestId { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public Guid RequestItemId { get; set; }
    public int LineNo { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialName { get; set; } = string.Empty;
    public Guid UomId { get; set; }
    public decimal Quantity { get; set; }
    public decimal AvailableQuantity { get; set; }
}

public sealed class ErpQuotationSourceCandidateDto
{
    public Guid QuotationId { get; set; }
    public string QuotationNo { get; set; } = string.Empty;
    public Guid QuotationItemId { get; set; }
    public Guid SupplierId { get; set; }
    public Guid CurrencyId { get; set; }
    public Guid MaterialId { get; set; }
    public Guid UomId { get; set; }
    public decimal Quantity { get; set; }
    public decimal AvailableQuantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal TaxRate { get; set; }
}

public sealed class SaveErpPurchaseRequestInput
{
    public Guid? Id { get; set; }
    public int? Revision { get; set; }
    public Guid? ProjectId { get; set; }
    public Guid? DepartmentId { get; set; }
    [Required, MaxLength(1000)] public string Reason { get; set; } = string.Empty;
    [Required, MinLength(1)] public List<SaveErpPurchaseRequestItemInput> Items { get; set; } = [];
}

public sealed class SubmitErpPurchaseRequestInput
{
    public int? Revision { get; set; }
    public Guid? CommandId { get; set; }
}


public sealed class SaveErpPurchaseRequestItemInput
{
    public Guid MaterialId { get; set; }
    [Range(typeof(decimal), "0.0001", "99999999999999.9999")] public decimal Quantity { get; set; }
    public DateTime RequiredDate { get; set; }
    [MaxLength(500)] public string? Remark { get; set; }
}

public sealed class ErpPurchaseRequestDetailDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public Guid? ProjectId { get; set; }
    public Guid ApplicantUserId { get; set; }
    public Guid? DepartmentId { get; set; }
    public DateTime RequestDate { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public List<ErpPurchaseRequestItemDto> Items { get; set; } = [];
}

public sealed class ErpPurchaseRequestItemDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialName { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public Guid UomId { get; set; }
    public decimal Quantity { get; set; }
    public DateTime RequiredDate { get; set; }
    public string? Remark { get; set; }
}

public sealed class SaveErpInquiryInput
{
    public Guid? Id { get; set; }
    public Guid? ProjectId { get; set; }
    [Required, MaxLength(200)] public string Title { get; set; } = string.Empty;
    public DateTime? QuoteDeadlineAt { get; set; }
    [Required, MinLength(1)] public List<SaveErpInquiryItemInput> Items { get; set; } = [];
}

public sealed class SaveErpInquiryItemInput
{
    public Guid MaterialId { get; set; }
    [Range(typeof(decimal), "0.0001", "99999999999999.9999")] public decimal Quantity { get; set; }
    public DateTime? RequiredDate { get; set; }
    [MaxLength(500)] public string? Remark { get; set; }
    public List<ErpRequestAllocationInput> RequestAllocations { get; set; } = [];
}

public sealed class ErpRequestAllocationInput
{
    public Guid RequestItemId { get; set; }
    [Range(typeof(decimal), "0.0001", "99999999999999.9999")] public decimal Quantity { get; set; }
}

public sealed class ErpInquiryDetailDto
{
    public Guid Id { get; set; }
    public string InquiryNo { get; set; } = string.Empty;
    public Guid? ProjectId { get; set; }
    public string Title { get; set; } = string.Empty;
    public DateTime? QuoteDeadlineAt { get; set; }
    public string Status { get; set; } = string.Empty;
    public List<ErpInquiryItemDto> Items { get; set; } = [];
}

public sealed class ErpInquiryItemDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid MaterialId { get; set; }
    public Guid UomId { get; set; }
    public decimal Quantity { get; set; }
    public DateTime? RequiredDate { get; set; }
    public string? Remark { get; set; }
    public List<ErpRequestAllocationInput> RequestAllocations { get; set; } = [];
}

public sealed class SaveErpQuotationInput
{
    public Guid? Id { get; set; }
    public Guid InquiryId { get; set; }
    public Guid SupplierId { get; set; }
    public Guid CurrencyId { get; set; }
    public DateTime? ValidUntil { get; set; }
    [Required, MinLength(1)] public List<SaveErpQuotationItemInput> Items { get; set; } = [];
}

public sealed class SaveErpQuotationItemInput
{
    public Guid InquiryItemId { get; set; }
    [Range(typeof(decimal), "0.0001", "99999999999999.9999")] public decimal Quantity { get; set; }
    [Range(typeof(decimal), "0", "9999999999999999.9999")] public decimal UnitPrice { get; set; }
    [Range(typeof(decimal), "0", "1")] public decimal TaxRate { get; set; }
    public DateTime? DeliveryDate { get; set; }
    [MaxLength(500)] public string? Remark { get; set; }
}

public sealed class ErpQuotationDetailDto
{
    public Guid Id { get; set; }
    public string QuotationNo { get; set; } = string.Empty;
    public Guid InquiryId { get; set; }
    public Guid SupplierId { get; set; }
    public Guid CurrencyId { get; set; }
    public DateTime? ValidUntil { get; set; }
    public string Status { get; set; } = string.Empty;
    public List<ErpQuotationItemDto> Items { get; set; } = [];
}

public sealed class ErpQuotationItemDto
{
    public Guid Id { get; set; }
    public Guid InquiryItemId { get; set; }
    public decimal Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal TaxRate { get; set; }
    public DateTime? DeliveryDate { get; set; }
    public string? Remark { get; set; }
}

public sealed class SaveErpPurchaseOrderInput
{
    public Guid? Id { get; set; }
    public int? Revision { get; set; }
    public Guid? ProjectId { get; set; }
    public Guid SupplierId { get; set; }
    public Guid CurrencyId { get; set; }
    public DateTime? ExpectedDate { get; set; }
    [MaxLength(1000)] public string? DirectPurchaseReason { get; set; }
    [Required, MinLength(1)] public List<SaveErpPurchaseOrderItemInput> Items { get; set; } = [];
}

public sealed class SaveErpPurchaseOrderItemInput
{
    public Guid MaterialId { get; set; }
    [Range(typeof(decimal), "0.0001", "99999999999999.9999")] public decimal OrderedQty { get; set; }
    [Range(typeof(decimal), "0", "9999999999999999.9999")] public decimal UnitPrice { get; set; }
    [Range(typeof(decimal), "0", "1")] public decimal TaxRate { get; set; }
    public DateTime? ExpectedDate { get; set; }
    [MaxLength(500)] public string? Remark { get; set; }
    public Guid? QuotationItemId { get; set; }
    public List<ErpRequestAllocationInput> RequestAllocations { get; set; } = [];
}

public sealed class ErpPurchaseOrderDetailDto
{
    public Guid Id { get; set; }
    public string OrderNo { get; set; } = string.Empty;
    public Guid? ProjectId { get; set; }
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public Guid CurrencyId { get; set; }
    public DateTime OrderDate { get; set; }
    public DateTime? ExpectedDate { get; set; }
    public string? DirectPurchaseReason { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public List<ErpPurchaseOrderItemDto> Items { get; set; } = [];
}

public sealed class ErpPurchaseOrderItemDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialName { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public Guid UomId { get; set; }
    public decimal OrderedQty { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal TaxRate { get; set; }
    public DateTime? ExpectedDate { get; set; }
    public string? Remark { get; set; }
    public Guid? QuotationItemId { get; set; }
    public List<ErpRequestAllocationInput> RequestAllocations { get; set; } = [];
}

public sealed class SubmitErpPurchaseOrderInput
{
    public int? Revision { get; set; }
    public Guid? CommandId { get; set; }
}
