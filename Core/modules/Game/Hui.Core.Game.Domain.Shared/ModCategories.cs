namespace Hui.Core.Game;

public static class ModCategories
{
    public const string Data = "data";
    public const string Texture = "texture";
    public const string Tweak = "tweak";
    public const string TotalConversion = "total_conversion";
    public const string Other = "other";

    public static readonly string[] All = [Data, Texture, Tweak, TotalConversion, Other];

    public static bool IsValid(string? category) =>
        !string.IsNullOrWhiteSpace(category) && All.Contains(category.Trim().ToLowerInvariant());
}
