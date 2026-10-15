namespace Hui.Core.Partner;

public static class PartnerCompanyStatuses
{
    public const string Pending = "pending";
    public const string Active = "active";
    public const string Suspended = "suspended";
    public const string Closed = "closed";

    public static readonly string[] All = [Pending, Active, Suspended, Closed];

    public static bool IsValid(string? status) =>
        !string.IsNullOrWhiteSpace(status) && All.Contains(status.Trim().ToLowerInvariant());
}

public static class PartnerMemberStatuses
{
    public const string Active = "active";
    public const string Disabled = "disabled";

    public static readonly string[] All = [Active, Disabled];

    public static bool IsValid(string? status) =>
        !string.IsNullOrWhiteSpace(status) && All.Contains(status.Trim().ToLowerInvariant());
}

public static class PartnerRoles
{
    public const string Owner = "owner";
    public const string Admin = "admin";
    public const string Commercial = "commercial";
    public const string Logistics = "logistics";
    public const string Finance = "finance";
    public const string Viewer = "viewer";

    public static readonly string[] All = [Owner, Admin, Commercial, Logistics, Finance, Viewer];

    public static bool IsValid(string? role) =>
        !string.IsNullOrWhiteSpace(role) && All.Contains(role.Trim().ToLowerInvariant());

    public static bool AreAllValid(IEnumerable<string>? roles)
    {
        if (roles == null) return false;
        var list = roles.ToList();
        if (list.Count == 0) return false;
        return list.All(IsValid);
    }
}

public static class PartnerBindingTypes
{
    public const string Supplier = "supplier";
    public const string Customer = "customer";
    public const string Outsourcer = "outsourcer";

    public static readonly string[] All = [Supplier, Customer, Outsourcer];

    public static bool IsValid(string? type) =>
        !string.IsNullOrWhiteSpace(type) && All.Contains(type.Trim().ToLowerInvariant());
}

public static class PartnerInvitationStatuses
{
    public const string Pending = "pending";
    public const string Accepted = "accepted";
    public const string Revoked = "revoked";
    public const string Expired = "expired";

    public static readonly string[] All = [Pending, Accepted, Revoked, Expired];

    public static bool IsValid(string? status) =>
        !string.IsNullOrWhiteSpace(status) && All.Contains(status.Trim().ToLowerInvariant());
}
