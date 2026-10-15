using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Partner.Admin;

public class PartnerCompanyAdminQueryInput : PageRequest
{
    public string? Status { get; set; }
    public string? Keyword { get; set; }
}

public class PartnerCompanyAdminListDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? UnifiedCreditCode { get; set; }
    public string? ContactName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string Status { get; set; } = string.Empty;
    public int BindingCount { get; set; }
    public int MemberCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PartnerCompanyAdminDetailDto : PartnerCompanyAdminListDto
{
    public string? Address { get; set; }
    public List<PartnerBindingAdminDto> Bindings { get; set; } = [];
    public List<PartnerMemberAdminDto> Members { get; set; } = [];
}

public class PartnerBindingAdminDto
{
    public Guid Id { get; set; }
    public Guid OrgId { get; set; }
    public string OrgName { get; set; } = string.Empty;
    public string BindingType { get; set; } = string.Empty;
    public Guid BusinessId { get; set; }
    public string BusinessName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class PartnerMemberAdminDto
{
    public Guid MemberId { get; set; }
    public Guid UserId { get; set; }
    public string Account { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public bool IsOwner { get; set; }
    public string Status { get; set; } = string.Empty;
    public List<string> Roles { get; set; } = [];
    public DateTime CreatedAt { get; set; }
}

public class AdminOpenSupplierCollaborationInput
{
    [Required]
    public Guid OrgId { get; set; }

    [Required]
    public Guid SupplierId { get; set; }

    [Required]
    [StringLength(200, MinimumLength = 2)]
    public string CompanyName { get; set; } = string.Empty;

    [StringLength(64)]
    public string? UnifiedCreditCode { get; set; }

    [EmailAddress]
    [StringLength(200)]
    public string? InviteeEmail { get; set; }

    [StringLength(50)]
    public string? InviteeMobile { get; set; }
}

public class AdminOpenCollaborationResultDto
{
    public Guid CompanyId { get; set; }
    public Guid InvitationId { get; set; }
    public string InvitationToken { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
}

public class ChangeCompanyStatusInput
{
    [Required]
    public string Status { get; set; } = string.Empty;

    [StringLength(500)]
    public string? Reason { get; set; }
}
