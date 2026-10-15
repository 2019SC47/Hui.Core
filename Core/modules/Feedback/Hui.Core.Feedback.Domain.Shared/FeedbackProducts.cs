namespace Hui.Core.Feedback;

public static class FeedbackProducts
{
    public const string Web = "web";
    public const string AdminWeb = "adminweb";
    public const string App = "app";
    public const string Game = "game";
    public const string CoreApi = "core_api";
    public const string Desktop = "desktop";

    public static readonly string[] All = [Web, AdminWeb, App, Game, CoreApi, Desktop];

    public static bool IsValid(string? productCode)
    {
        return !string.IsNullOrWhiteSpace(productCode) && All.Contains(productCode.Trim().ToLowerInvariant());
    }
}
