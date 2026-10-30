namespace Hui.Core.TMS;

public static class TmsStatuses
{
    public const string Draft = "draft";
}

public static class TmsActions
{
    public const string Create = "create";
    public const string Update = "update";
    public const string Track = "track";
    public const string Pod = "pod";
}

public static class TmsEventCodes
{
    public const string Departed = "departed";
    public const string Arrived = "arrived";
    public const string Exception = "exception";
    public const string Note = "note";

    public static bool IsKnown(string code) =>
        code is Departed or Arrived or Exception or Note;
}
