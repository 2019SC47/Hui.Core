using SqlSugar;

namespace Hui.Core.Partner.Entities;

[SugarTable("partner_company")]
public class PartnerCompany
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "name")]
    public string Name { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "unified_credit_code", IsNullable = true)]
    public string? UnifiedCreditCode { get; set; }

    [SugarColumn(ColumnName = "country_code", IsNullable = true)]
    public string? CountryCode { get; set; }

    [SugarColumn(ColumnName = "contact_name", IsNullable = true)]
    public string? ContactName { get; set; }

    [SugarColumn(ColumnName = "phone", IsNullable = true)]
    public string? Phone { get; set; }

    [SugarColumn(ColumnName = "email", IsNullable = true)]
    public string? Email { get; set; }

    [SugarColumn(ColumnName = "address", IsNullable = true)]
    public string? Address { get; set; }

    [SugarColumn(ColumnName = "status")]
    public string Status { get; set; } = PartnerCompanyStatuses.Pending;

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}

[SugarTable("partner_company_member")]
public class PartnerCompanyMember
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "company_id")]
    public Guid CompanyId { get; set; }

    [SugarColumn(ColumnName = "user_id")]
    public Guid UserId { get; set; }

    [SugarColumn(ColumnName = "display_name")]
    public string DisplayName { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "title", IsNullable = true)]
    public string? Title { get; set; }

    [SugarColumn(ColumnName = "mobile", IsNullable = true)]
    public string? Mobile { get; set; }

    [SugarColumn(ColumnName = "email", IsNullable = true)]
    public string? Email { get; set; }

    [SugarColumn(ColumnName = "is_owner")]
    public bool IsOwner { get; set; }

    [SugarColumn(ColumnName = "status")]
    public string Status { get; set; } = PartnerMemberStatuses.Active;

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [SugarColumn(ColumnName = "updated_at", IsNullable = true)]
    public DateTime? UpdatedAt { get; set; }
}

[SugarTable("partner_member_role")]
public class PartnerMemberRole
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "member_id")]
    public Guid MemberId { get; set; }

    [SugarColumn(ColumnName = "role_code")]
    public string RoleCode { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "created_by")]
    public Guid CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

[SugarTable("partner_company_binding")]
public class PartnerCompanyBinding
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "company_id")]
    public Guid CompanyId { get; set; }

    [SugarColumn(ColumnName = "org_id")]
    public Guid OrgId { get; set; }

    [SugarColumn(ColumnName = "binding_type")]
    public string BindingType { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "business_id")]
    public Guid BusinessId { get; set; }

    [SugarColumn(ColumnName = "status")]
    public string Status { get; set; } = "active";

    [SugarColumn(ColumnName = "created_by")]
    public Guid CreatedBy { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [SugarColumn(ColumnName = "ended_at", IsNullable = true)]
    public DateTime? EndedAt { get; set; }
}

[SugarTable("partner_invitation")]
public class PartnerInvitation
{
    [SugarColumn(ColumnName = "id", IsPrimaryKey = true)]
    public Guid Id { get; set; }

    [SugarColumn(ColumnName = "company_id")]
    public Guid CompanyId { get; set; }

    [SugarColumn(ColumnName = "invitee_email", IsNullable = true)]
    public string? InviteeEmail { get; set; }

    [SugarColumn(ColumnName = "invitee_mobile", IsNullable = true)]
    public string? InviteeMobile { get; set; }

    [SugarColumn(ColumnName = "token_hash")]
    public string TokenHash { get; set; } = string.Empty;

    [SugarColumn(ColumnName = "role_codes", IsJson = true)]
    public List<string> RoleCodes { get; set; } = [];

    [SugarColumn(ColumnName = "status")]
    public string Status { get; set; } = PartnerInvitationStatuses.Pending;

    [SugarColumn(ColumnName = "expires_at")]
    public DateTime ExpiresAt { get; set; }

    [SugarColumn(ColumnName = "invited_by")]
    public Guid InvitedBy { get; set; }

    [SugarColumn(ColumnName = "accepted_by", IsNullable = true)]
    public Guid? AcceptedBy { get; set; }

    [SugarColumn(ColumnName = "accepted_at", IsNullable = true)]
    public DateTime? AcceptedAt { get; set; }

    [SugarColumn(ColumnName = "created_at")]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
