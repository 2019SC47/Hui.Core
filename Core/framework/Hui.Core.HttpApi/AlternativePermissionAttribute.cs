namespace Hui.Core.HttpApi;

/// <summary>
/// 声明共享只读接口除主权限外可接受的其他业务权限。
/// </summary>
[AttributeUsage(AttributeTargets.Method, AllowMultiple = false)]
public sealed class AlternativePermissionAttribute(params string[] permissionCodes) : Attribute
{
    public IReadOnlyList<string> PermissionCodes { get; } = permissionCodes
        .Where(x => !string.IsNullOrWhiteSpace(x))
        .Select(x => x.Trim())
        .Distinct(StringComparer.OrdinalIgnoreCase)
        .ToArray();
}
