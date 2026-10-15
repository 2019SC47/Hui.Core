namespace Hui.Core;

public static class UserDisplayNames
{
    public static string ForAdmin(string? name, string? nickname, string? loginName, string? account) =>
        First(name, nickname, loginName, account);

    public static string ForPublic(string? nickname, string? name, string? loginName, string? account) =>
        First(nickname, name, loginName, account);

    private static string First(params string?[] values)
    {
        foreach (var value in values)
        {
            if (!string.IsNullOrWhiteSpace(value))
                return value.Trim();
        }

        return string.Empty;
    }
}
