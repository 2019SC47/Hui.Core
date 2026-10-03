namespace Hui.Core.Poll;

public static class PollStatuses
{
    public const string Draft = "draft";
    public const string Published = "published";
    public const string Closed = "closed";
    public const string Cancelled = "cancelled";
}

public static class PollChoiceModes
{
    public const string Single = "single";
    public const string Multiple = "multiple";
}

public static class PollAnonymousModes
{
    public const string PublicIdentity = "public_identity";
    public const string HiddenIdentity = "hidden_identity";
    public const string Anonymous = "anonymous";
}

public static class PollResultPolicies
{
    public const string Always = "always";
    public const string AfterVote = "after_vote";
    public const string AfterEnd = "after_end";
    public const string AdminOnly = "admin_only";
}

public static class PollVoterPolicies
{
    public const string Public = "public";
    public const string Authenticated = "authenticated";
    public const string BindingScope = "binding_scope";
    public const string Custom = "custom";
}

public static class PollBallotStatuses
{
    public const string Valid = "valid";
    public const string Revoked = "revoked";
    public const string Invalid = "invalid";
}

public static class PollGovernanceActions
{
    public const string AdminClose = "admin_close";
    public const string InvalidateBallot = "invalidate_ballot";
    public const string Recount = "recount";
}

public static class PollBindingTargetTypes
{
    public const string ForumTopic = "forum.topic";
    public const string SpacePost = "space.post";
    public const string BlogPost = "blog.post";
    public const string Circle = "circle";
    public const string Activity = "activity";
}

public static class PollLimits
{
    public const int MaxOptions = 100;
    public const int MaxChoicesPerBallot = 100;
}
