namespace Hui.Core.Literature;

public static class LiteratureStatuses
{
    public const short Draft = 0;
    public const short Published = 1;
    public const short Hidden = 2;

    public static bool IsValid(short status) => status is Draft or Published or Hidden;

    /// <summary>
    /// 管理端治理状态流转守卫：仅允许在已发布(1)与已下架(2)之间流转，禁止直接将草稿(0)上线或下架。
    /// </summary>
    public static bool CanAdminTransition(short fromStatus, short toStatus) =>
        (fromStatus == Published && toStatus == Hidden)
        || (fromStatus == Hidden && toStatus == Published);
}
