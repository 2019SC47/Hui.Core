using SqlSugar;

namespace Hui.Core.ERP.Entities;

[SugarTable("erp_purchase_request")]
public class ErpPurchaseRequest
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "request_no")] public string RequestNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "project_id", IsNullable = true)] public Guid? ProjectId { get; set; }
    [SugarColumn(ColumnName = "applicant_user_id")] public Guid ApplicantUserId { get; set; }
    [SugarColumn(ColumnName = "department_id", IsNullable = true)] public Guid? DepartmentId { get; set; }
    [SugarColumn(ColumnName = "request_date")] public DateTime RequestDate { get; set; }
    [SugarColumn(ColumnName = "reason")] public string Reason { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "submitted_at", IsNullable = true)] public DateTime? SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_purchase_request_item")]
public class ErpPurchaseRequestItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "request_id")] public Guid RequestId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "material_name")] public string MaterialName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "specification", IsNullable = true)] public string? Specification { get; set; }
    [SugarColumn(ColumnName = "uom_id")] public Guid UomId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
    [SugarColumn(ColumnName = "required_date")] public DateTime RequiredDate { get; set; }
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
}

[SugarTable("erp_inquiry")]
public class ErpInquiry
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "inquiry_no")] public string InquiryNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "project_id", IsNullable = true)] public Guid? ProjectId { get; set; }
    [SugarColumn(ColumnName = "title")] public string Title { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "quote_deadline_at", IsNullable = true)] public DateTime? QuoteDeadlineAt { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "published_at", IsNullable = true)] public DateTime? PublishedAt { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_inquiry_item")]
public class ErpInquiryItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "inquiry_id")] public Guid InquiryId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "uom_id")] public Guid UomId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
    [SugarColumn(ColumnName = "required_date", IsNullable = true)] public DateTime? RequiredDate { get; set; }
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
}

[SugarTable("erp_supplier_quotation")]
public class ErpSupplierQuotation
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "quotation_no")] public string QuotationNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "inquiry_id")] public Guid InquiryId { get; set; }
    [SugarColumn(ColumnName = "supplier_id")] public Guid SupplierId { get; set; }
    [SugarColumn(ColumnName = "currency_id")] public Guid CurrencyId { get; set; }
    [SugarColumn(ColumnName = "valid_until", IsNullable = true)] public DateTime? ValidUntil { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "submitted_at", IsNullable = true)] public DateTime? SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "entered_by")] public Guid EnteredBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_supplier_quotation_item")]
public class ErpSupplierQuotationItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "quotation_id")] public Guid QuotationId { get; set; }
    [SugarColumn(ColumnName = "inquiry_item_id")] public Guid InquiryItemId { get; set; }
    [SugarColumn(ColumnName = "quantity")] public decimal Quantity { get; set; }
    [SugarColumn(ColumnName = "unit_price")] public decimal UnitPrice { get; set; }
    [SugarColumn(ColumnName = "tax_rate")] public decimal TaxRate { get; set; }
    [SugarColumn(ColumnName = "delivery_date", IsNullable = true)] public DateTime? DeliveryDate { get; set; }
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
}

[SugarTable("erp_purchase_order")]
public class ErpPurchaseOrder
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "order_no")] public string OrderNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "project_id", IsNullable = true)] public Guid? ProjectId { get; set; }
    [SugarColumn(ColumnName = "supplier_id")] public Guid SupplierId { get; set; }
    [SugarColumn(ColumnName = "supplier_name")] public string SupplierName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "currency_id")] public Guid CurrencyId { get; set; }
    [SugarColumn(ColumnName = "order_date")] public DateTime OrderDate { get; set; }
    [SugarColumn(ColumnName = "expected_date", IsNullable = true)] public DateTime? ExpectedDate { get; set; }
    [SugarColumn(ColumnName = "direct_purchase_reason", IsNullable = true)] public string? DirectPurchaseReason { get; set; }
    [SugarColumn(ColumnName = "status")] public string Status { get; set; } = "DRAFT";
    [SugarColumn(ColumnName = "revision")] public int Revision { get; set; }
    [SugarColumn(ColumnName = "submitted_at", IsNullable = true)] public DateTime? SubmittedAt { get; set; }
    [SugarColumn(ColumnName = "approved_at", IsNullable = true)] public DateTime? ApprovedAt { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "updated_at", IsNullable = true)] public DateTime? UpdatedAt { get; set; }
}

[SugarTable("erp_purchase_order_item")]
public class ErpPurchaseOrderItem
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "order_id")] public Guid OrderId { get; set; }
    [SugarColumn(ColumnName = "line_no")] public int LineNo { get; set; }
    [SugarColumn(ColumnName = "material_id")] public Guid MaterialId { get; set; }
    [SugarColumn(ColumnName = "material_name")] public string MaterialName { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "specification", IsNullable = true)] public string? Specification { get; set; }
    [SugarColumn(ColumnName = "uom_id")] public Guid UomId { get; set; }
    [SugarColumn(ColumnName = "ordered_qty")] public decimal OrderedQty { get; set; }
    [SugarColumn(ColumnName = "received_qty")] public decimal ReceivedQty { get; set; }
    [SugarColumn(ColumnName = "unit_price")] public decimal UnitPrice { get; set; }
    [SugarColumn(ColumnName = "tax_rate")] public decimal TaxRate { get; set; }
    [SugarColumn(ColumnName = "expected_date", IsNullable = true)] public DateTime? ExpectedDate { get; set; }
    [SugarColumn(ColumnName = "remark", IsNullable = true)] public string? Remark { get; set; }
}

[SugarTable("erp_document_relation")]
public class ErpDocumentRelation
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)] public Guid Id { get; set; }
    [SugarColumn(ColumnName = "org_id")] public Guid OrgId { get; set; }
    [SugarColumn(ColumnName = "source_document_type")] public string SourceDocumentType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "source_document_id")] public Guid SourceDocumentId { get; set; }
    [SugarColumn(ColumnName = "source_document_no")] public string SourceDocumentNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "source_node_type")] public string SourceNodeType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "source_node_id")] public Guid SourceNodeId { get; set; }
    [SugarColumn(ColumnName = "source_line_no", IsNullable = true)] public int? SourceLineNo { get; set; }
    [SugarColumn(ColumnName = "target_document_type")] public string TargetDocumentType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "target_document_id")] public Guid TargetDocumentId { get; set; }
    [SugarColumn(ColumnName = "target_document_no")] public string TargetDocumentNo { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "target_node_type")] public string TargetNodeType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "target_node_id")] public Guid TargetNodeId { get; set; }
    [SugarColumn(ColumnName = "target_line_no", IsNullable = true)] public int? TargetLineNo { get; set; }
    [SugarColumn(ColumnName = "link_type")] public string LinkType { get; set; } = string.Empty;
    [SugarColumn(ColumnName = "related_qty", IsNullable = true)] public decimal? RelatedQty { get; set; }
    [SugarColumn(ColumnName = "related_amount", IsNullable = true)] public decimal? RelatedAmount { get; set; }
    [SugarColumn(ColumnName = "currency_id", IsNullable = true)] public Guid? CurrencyId { get; set; }
    [SugarColumn(ColumnName = "created_by")] public Guid CreatedBy { get; set; }
    [SugarColumn(ColumnName = "created_at")] public DateTime CreatedAt { get; set; }
    [SugarColumn(ColumnName = "effective_at", IsNullable = true)] public DateTime? EffectiveAt { get; set; }
    [SugarColumn(ColumnName = "voided_by", IsNullable = true)] public Guid? VoidedBy { get; set; }
    [SugarColumn(ColumnName = "voided_at", IsNullable = true)] public DateTime? VoidedAt { get; set; }
    [SugarColumn(ColumnName = "void_reason", IsNullable = true)] public string? VoidReason { get; set; }
}
