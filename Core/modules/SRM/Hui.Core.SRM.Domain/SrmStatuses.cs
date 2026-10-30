namespace Hui.Core.SRM.Entities;

public static class SrmQualificationStatuses
{
    public const string Active = "active";
}

public static class SrmReviewConclusions
{
    public const string Approved = "approved";
    public const string Rejected = "rejected";

    public static readonly string[] All = [Approved, Rejected];
}

public static class SrmExpireStates
{
    public const string Valid = "valid";
    public const string Expiring = "expiring";
    public const string Expired = "expired";
    public const string None = "none";

    public const int ExpiringDays = 30;

    public static readonly string[] All = [Valid, Expiring, Expired, None];

    public static string Of(DateTime? validUntil, DateTime now)
    {
        if (!validUntil.HasValue) return None;
        if (validUntil.Value < now) return Expired;
        if (validUntil.Value <= now.AddDays(ExpiringDays)) return Expiring;
        return Valid;
    }
}
