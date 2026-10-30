namespace Hui.Core.HRM;

public static class HrmAssignmentStatuses
{
    public const string Draft = "draft";
    public const string Active = "active";
    public const string History = "history";
}

public static class HrmContractStatuses
{
    public const string Draft = "draft";
    public const string Active = "active";
    public const string Terminated = "terminated";
}

public static class HrmContractTypes
{
    public const string FixedTerm = "fixed_term";
    public const string OpenEnded = "open_ended";
    public const string Internship = "internship";
    public const string Service = "service";

    public static readonly string[] All = [FixedTerm, OpenEnded, Internship, Service];
}

public static class HrmCommandTargets
{
    public const string Assignment = "assignment";
    public const string Contract = "contract";
}

public static class HrmActions
{
    public const string Create = "create";
    public const string Update = "update";
    public const string Activate = "activate";
    public const string Terminate = "terminate";
}
