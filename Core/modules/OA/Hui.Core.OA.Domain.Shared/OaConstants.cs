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
    public const string Overtime = "oa.overtime";
    public const string Seal = "oa.seal";
    public const string Supply = "oa.supply";
    public const string CertificateLoan = "oa.certificate-loan";
    public const string AssetLoan = "oa.asset-loan";
    public const string Vehicle = "oa.vehicle";
    public const string Visitor = "oa.visitor";
}

public static class OaOvertimeSettlementTypes
{
    public const string TimeOff = "TIME_OFF";
    public const string Payment = "PAYMENT";
}

public static class OaCertificateLoanExecutionStatuses
{
    public const string Pending = "PENDING";
    public const string Borrowed = "BORROWED";
    public const string Returned = "RETURNED";
}

public static class OaAssetLoanExecutionStatuses
{
    public const string Pending = "PENDING";
    public const string Borrowed = "BORROWED";
    public const string Returned = "RETURNED";
}

public static class OaVehicleDispatchStatuses
{
    public const string Assigned = "ASSIGNED";
    public const string Departed = "DEPARTED";
    public const string Returned = "RETURNED";
}

public static class OaVisitorExecutionStatuses
{
    public const string Pending = "PENDING";
    public const string Arrived = "ARRIVED";
    public const string Left = "LEFT";
}

public static class OaResourceBookingStatuses
{
    public const string Held = "HELD";
    public const string Released = "RELEASED";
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
