namespace Hui.Core.Feedback;

public static class FeedbackTypes
{
    public const string Bug = "bug";
    public const string Feature = "feature";
    public const string Experience = "experience";

    public static readonly string[] All = [Bug, Feature, Experience];

    public static bool IsValid(string? type)
    {
        return !string.IsNullOrWhiteSpace(type) && All.Contains(type.Trim().ToLowerInvariant());
    }
}
