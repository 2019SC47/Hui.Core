namespace Hui.Core.System.Auth;

public static class QrLoginStates
{
    public const short Pending = 0;
    public const short Scanned = 1;
    public const short Confirmed = 2;
    public const short Canceled = 3;
    public const short Consumed = 4;

    public static string ToName(short state) => state switch
    {
        Scanned => "scanned",
        Confirmed => "confirmed",
        Canceled => "canceled",
        Consumed => "consumed",
        _ => "pending"
    };
}
