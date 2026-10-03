namespace Hui.Core.System.Notifications;

public static class NotificationTypes
{
    public const string System = "system";
    public const string Comment = "comment";
    public const string Reply = "reply";
    public const string Like = "like";
    public const string Follow = "follow";
    public const string FriendRequest = "friend-request";
}

public static class NotificationBroadcastTargetTypes
{
    public const string All = "ALL";
    public const string User = "USER";
    public const string Department = "DEPARTMENT";
}
