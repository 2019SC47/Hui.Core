namespace Hui.Core.EAM.Entities;

public static class EamInspectionResults
{
    public const string Normal = "normal";
    public const string Abnormal = "abnormal";
    public static readonly string[] All = [Normal, Abnormal];
}

public static class EamRepairStatuses
{
    public const string Open = "open";
    public const string Repaired = "repaired";
    public static readonly string[] All = [Open, Repaired];
}
