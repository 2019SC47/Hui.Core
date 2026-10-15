namespace Hui.Core.Feedback;

public static class FeedbackStatuses
{
    public const string Pending = "pending";
    public const string Confirmed = "confirmed";
    public const string InProgress = "in_progress";
    public const string Resolved = "resolved";
    public const string Closed = "closed";
    public const string Rejected = "rejected";

    public static readonly string[] All = [Pending, Confirmed, InProgress, Resolved, Closed, Rejected];

    public static bool CanTransition(string fromStatus, string toStatus)
    {
        var from = fromStatus.Trim().ToLowerInvariant();
        var to = toStatus.Trim().ToLowerInvariant();

        if (from == to) return true;

        return from switch
        {
            Pending => to is Confirmed or InProgress or Rejected,
            Confirmed => to is InProgress or Resolved or Rejected,
            InProgress => to is Resolved or Closed or Rejected,
            Resolved => to is Closed or InProgress,
            Rejected => to is Pending, // 允许管理员重新打回待审或重开
            Closed => false, // 关闭为终态，不可再变
            _ => false
        };
    }

    public static bool IsTerminal(string status)
    {
        return status.Trim().ToLowerInvariant() == Closed;
    }
}
