using System.Text.RegularExpressions;

namespace Hui.Core.Game;

public static class ModSecurityRules
{
    public const int SupportedApiVersion = 1;

    public static readonly string[] AllowedExtensions = [".zip", ".json", ".png", ".jpg", ".jpeg"];

    public static readonly string[] ForbiddenExecutableExtensions =
    [
        ".dll", ".exe", ".bat", ".cmd", ".sh", ".so", ".dylib", ".assetbundle",
        ".bin", ".msi", ".vbs", ".ps1", ".com", ".scr", ".jar"
    ];

    private static readonly Regex IdentifierRegex = new(@"^[a-z][a-z0-9._-]{0,63}$", RegexOptions.Compiled);

    public static bool IsValidIdentifier(string? identifier)
    {
        if (string.IsNullOrWhiteSpace(identifier)) return false;
        return IdentifierRegex.IsMatch(identifier.Trim());
    }

    public static bool IsAllowedPackageExtension(string? fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName)) return false;
        var ext = Path.GetExtension(fileName).ToLowerInvariant();
        if (ForbiddenExecutableExtensions.Contains(ext)) return false;
        return AllowedExtensions.Contains(ext);
    }
}
