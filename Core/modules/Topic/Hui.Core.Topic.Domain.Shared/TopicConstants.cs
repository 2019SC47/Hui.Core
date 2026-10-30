namespace Hui.Core.Topic;

public static class TopicStatuses
{
    public const string Active = "active";
    public const string Disabled = "disabled";
}

public static class TopicBindingTargetTypes
{
    public const string BlogPost = "blog.post";
    public const string ForumTopic = "forum.topic";
    public const string SpacePost = "space.post";
    public const string Video = "video";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        BlogPost,
        ForumTopic,
        SpacePost,
        Video
    };
}

public static class TopicLimits
{
    public const int MaxPageSize = 50;
    public const int MaxNameLength = 100;
    public const int MaxDescriptionLength = 1000;
    public const int MaxTopicsPerTarget = 10;
}

public static class TopicGovernanceActions
{
    public const string Recount = "recount";
}
