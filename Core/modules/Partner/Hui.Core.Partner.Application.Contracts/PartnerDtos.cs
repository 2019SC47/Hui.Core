using System.ComponentModel.DataAnnotations;

namespace Hui.Core.Partner;

public class MyCompanyDto
{
    public Guid CompanyId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string? UnifiedCreditCode { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool IsOwner { get; set; }
    public List<string> Roles { get; set; } = [];
    public DateTime JoinedAt { get; set; }
}

public class PartnerContextDto
{
    public Guid CompanyId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public bool IsOwner { get; set; }
    public List<string> Roles { get; set; } = [];
    public List<PartnerBindingSummaryDto> Bindings { get; set; } = [];
    public List<string> AllowedModules { get; set; } = [];
}

public class PartnerBindingSummaryDto
{
    public Guid Id { get; set; }
    public Guid OrgId { get; set; }
    public string BindingType { get; set; } = string.Empty;
    public Guid BusinessId { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class PartnerCompanyDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? UnifiedCreditCode { get; set; }
    public string? CountryCode { get; set; }
    public string? ContactName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class UpdatePartnerCompanyInput
{
    [StringLength(100)]
    public string? ContactName { get; set; }

    [StringLength(50)]
    public string? Phone { get; set; }

    [StringLength(200)]
    [EmailAddress]
    public string? Email { get; set; }

    [StringLength(500)]
    public string? Address { get; set; }
}

public class PartnerMemberDto
{
    public Guid MemberId { get; set; }
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? Title { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public bool IsOwner { get; set; }
    public string Status { get; set; } = string.Empty;
    public List<string> Roles { get; set; } = [];
    public DateTime CreatedAt { get; set; }
}

public class CreateMemberInvitationInput
{
    [EmailAddress]
    [StringLength(200)]
    public string? InviteeEmail { get; set; }

    [StringLength(50)]
    public string? InviteeMobile { get; set; }

    [Required]
    public List<string> RoleCodes { get; set; } = [];
}

public class PartnerInvitationResultDto
{
    public Guid InvitationId { get; set; }
    public string Token { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
}

public class PartnerInvitationDto
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public string? InviteeEmail { get; set; }
    public string? InviteeMobile { get; set; }
    public List<string> RoleCodes { get; set; } = [];
    public string Status { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class UpdateMemberRolesInput
{
    [Required]
    public List<string> RoleCodes { get; set; } = [];
}

public class PartnerRfqListDto
{
    public Guid InquiryId { get; set; }
    public string InquiryNo { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public DateTime? QuoteDeadlineAt { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? PublishedAt { get; set; }
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public string ResponseStatus { get; set; } = string.Empty;
    public DateTime? RespondedAt { get; set; }
    public bool HasQuotation { get; set; }
    public string? QuotationStatus { get; set; }
    public int? QuotationVersionNo { get; set; }
}

public class PartnerRfqDetailDto
{
    public Guid InquiryId { get; set; }
    public string InquiryNo { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public DateTime? QuoteDeadlineAt { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? PublishedAt { get; set; }
    public Guid SupplierId { get; set; }
    public string SupplierName { get; set; } = string.Empty;
    public string ResponseStatus { get; set; } = string.Empty;
    public DateTime? RespondedAt { get; set; }
    public string? ResponseReason { get; set; }
    public List<PartnerRfqItemDto> Items { get; set; } = [];
    public PartnerQuotationDto? LatestQuotation { get; set; }
}

public class PartnerRfqItemDto
{
    public Guid InquiryItemId { get; set; }
    public int LineNo { get; set; }
    public Guid MaterialId { get; set; }
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public Guid UomId { get; set; }
    public string UomName { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public DateTime? RequiredDate { get; set; }
    public string? Remark { get; set; }
}

public class PartnerDeclineRfqInput
{
    [Required(ErrorMessage = "拒绝原因必填。")]
    [StringLength(500, ErrorMessage = "原因最多500字符。")]
    public string Reason { get; set; } = string.Empty;
}

public class PartnerSaveQuotationInput
{
    public Guid CurrencyId { get; set; }
    public DateTime? ValidUntil { get; set; }
    public int ExpectedRevision { get; set; }
    public List<PartnerSaveQuotationItemInput> Items { get; set; } = [];
}

public class PartnerSaveQuotationItemInput
{
    public Guid InquiryItemId { get; set; }
    [Range(0, 999999999.99)]
    public decimal UnitPrice { get; set; }
    [Range(0, 100)]
    public decimal TaxRate { get; set; }
    public DateTime? DeliveryDate { get; set; }
    [StringLength(500)]
    public string? Remark { get; set; }
}

public class PartnerSubmitQuotationInput
{
    public Guid CurrencyId { get; set; }
    public DateTime? ValidUntil { get; set; }
    public int ExpectedRevision { get; set; }
    public List<PartnerSaveQuotationItemInput> Items { get; set; } = [];
}

public class PartnerQuotationDto
{
    public Guid QuotationId { get; set; }
    public string QuotationNo { get; set; } = string.Empty;
    public Guid InquiryId { get; set; }
    public Guid SupplierId { get; set; }
    public int VersionNo { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public Guid CurrencyId { get; set; }
    public DateTime? ValidUntil { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public List<PartnerQuotationItemDto> Items { get; set; } = [];
}

public class PartnerQuotationItemDto
{
    public Guid Id { get; set; }
    public Guid InquiryItemId { get; set; }
    public decimal Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal TaxRate { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public DateTime? DeliveryDate { get; set; }
    public string? Remark { get; set; }
}

