namespace Hui.Wpf;

/// <summary>桌面通知能打开的页面。没有对应页时保持 None。</summary>
public enum NotificationLanding
{
    None,
    Blog,
    Forum,
    Video,
    Space,
    Contacts,
    Chat
}

/// <summary>通知点击目标。ContentId 只在详情页需要。</summary>
public readonly record struct NotificationTarget(NotificationLanding Landing, Guid? ContentId);

/// <summary>
/// 按 Core NotificationBizTypes 落到 WPF 已有页面。
/// 生产管理对象和没有用户主页的类型返回 None。
/// </summary>
public static class NotificationNavigation
{
    public const string FallbackMessage = "该业务暂无桌面端详情，已标记为已读";

    public static NotificationTarget Resolve(string? bizType, Guid? bizId)
    {
        var type = bizType?.Trim().ToLowerInvariant() ?? "";
        if (type.Length == 0)
        {
            return new NotificationTarget(NotificationLanding.None, null);
        }

        var id = bizId is Guid value && value != Guid.Empty ? value : (Guid?)null;
        return type switch
        {
            "blog" when id is Guid blogId => new NotificationTarget(NotificationLanding.Blog, blogId),
            "forum-topic" or "forum" or "topic" when id is Guid topicId => new NotificationTarget(NotificationLanding.Forum, topicId),
            "video" when id is Guid videoId => new NotificationTarget(NotificationLanding.Video, videoId),
            "space-post" or "feed" or "post" when id is not null => new NotificationTarget(NotificationLanding.Space, null),
            "friend-request" when id is not null => new NotificationTarget(NotificationLanding.Contacts, null),
            "chat" => new NotificationTarget(NotificationLanding.Chat, null),
            _ => new NotificationTarget(NotificationLanding.None, null)
        };
    }
}
