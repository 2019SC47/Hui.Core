namespace Hui.Core.Literature;

public static class LiteratureCommentStatuses
{
    public const short Visible = 1;
    public const short Hidden = 2;

    public static bool IsValid(short status) => status is Visible or Hidden;
}
