namespace Hui.Core.System.Notifications;

public static class NotificationTypes
{
    public const string System = "system";
    public const string Comment = "comment";
    public const string Reply = "reply";
    public const string Mention = "mention";
    public const string Like = "like";
    public const string Follow = "follow";
    public const string FriendRequest = "friend-request";
}

public static class NotificationBizTypes
{
    public const string Blog = "blog";
    public const string ForumTopic = "forum-topic";
    public const string SpacePost = "space-post";
    public const string Video = "video";
    public const string User = "user";
    public const string FriendRequest = "friend-request";

    public const string OaNotice = "oa.notice";
    public const string OaMeeting = "oa.meeting";
    public const string OaCirculation = "oa.circulation";
    public const string OaLeave = "oa.leave";
    public const string OaTrip = "oa.trip";
    public const string OaExpense = "oa.expense";
    public const string OaOvertime = "oa.overtime";
    public const string OaSeal = "oa.seal";
    public const string OaSupply = "oa.supply";
    public const string OaCertificateLoan = "oa.certificate-loan";
    public const string OaAssetLoan = "oa.asset-loan";
    public const string OaVehicle = "oa.vehicle";
    public const string OaVisitor = "oa.visitor";
}

public static class NotificationBroadcastTargetTypes
{
    public const string All = "ALL";
    public const string User = "USER";
    public const string Department = "DEPARTMENT";
}
