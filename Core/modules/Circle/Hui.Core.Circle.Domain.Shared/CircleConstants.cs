namespace Hui.Core.Circle;

public static class CircleVisibilities
{
    public const string Public = "public";
    public const string Unlisted = "unlisted";
    public const string Private = "private";
}

public static class CircleJoinPolicies
{
    public const string Open = "open";
    public const string Application = "application";
    public const string Invite = "invite";
}

public static class CircleStatuses
{
    public const string Active = "active";
    public const string Closed = "closed";
    public const string Disabled = "disabled";
}

public static class CircleMemberRoles
{
    public const string Owner = "owner";
    public const string Admin = "admin";
    public const string Moderator = "moderator";
    public const string Member = "member";
}

public static class CircleMemberStatuses
{
    public const string Active = "active";
    public const string Left = "left";
    public const string Removed = "removed";
}

public static class CircleJoinRequestStatuses
{
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
    public const string Cancelled = "cancelled";
}

public static class CircleJoinStates
{
    public const string Joined = "joined";
    public const string Pending = "pending";
}

public static class CircleLimits
{
    public const int MaxPageSize = 50;
    public const int MaxNameLength = 100;
    public const int MaxDescriptionLength = 1000;
}

public static class CircleGovernanceActions
{
    public const string Recount = "recount";
}
