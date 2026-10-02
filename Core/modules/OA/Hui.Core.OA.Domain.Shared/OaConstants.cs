namespace Hui.Core.OA;

public static class OaNoticeStatuses
{
    public const short Draft = 0;
    public const short Published = 1;
    public const short Offline = 2;
}

public static class OaNoticeTargetTypes
{
    public const string All = "ALL";
    public const string Department = "DEPARTMENT";
    public const string User = "USER";
}

public static class OaMeetingStatuses
{
    public const short Scheduled = 0;
    public const short Canceled = 1;
    public const short Completed = 2;
}

public static class OaMeetingMemberTypes
{
    public const string Organizer = "ORGANIZER";
    public const string Participant = "PARTICIPANT";
}

public static class OaRequestStatuses
{
    public const short Draft = 0;
    public const short Pending = 1;
    public const short Approved = 2;
    public const short Rejected = 3;
    public const short Canceled = 4;
}

public static class OaLeaveTypes
{
    public const string Annual = "ANNUAL";
    public const string Sick = "SICK";
    public const string Personal = "PERSONAL";
    public const string Marriage = "MARRIAGE";
    public const string Maternity = "MATERNITY";
    public const string Other = "OTHER";
}

public static class OaWorkflowBizTypes
{
    public const string Leave = "oa.leave";
    public const string Trip = "oa.trip";
    public const string Expense = "oa.expense";
    public const string Seal = "oa.seal";
    public const string Supply = "oa.supply";
}

public static class OaStorageBizTypes
{
    public const string Expense = "oa-expense";
}

public static class OaWorkflowModelCodes
{
    public const string Leave = "OA_LEAVE";
    public const string Trip = "OA_TRIP";
    public const string Expense = "OA_EXPENSE";
}

