namespace Hui.Core.Game;

public static class ModStatuses
{
    public const short Draft = 0;
    public const short Published = 1;
    public const short Hidden = 2;

    public static bool IsValid(short status) => status is Draft or Published or Hidden;

    /// <summary>
    /// 管理端治理仅允许在 已发布(1) 与 已下架(2) 之间流转；严禁管理端直接越过作者发布草稿(0)。
    /// </summary>
    public static bool CanAdminTransition(short fromStatus, short toStatus) =>
        (fromStatus == Published && toStatus == Hidden)
        || (fromStatus == Hidden && toStatus == Published);
}
