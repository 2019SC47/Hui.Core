namespace Hui.Core.System.ApiActions;

public sealed class ApiActionDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Controller { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string HttpMethod { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string AuthType { get; set; } = string.Empty;
    public string? RoleCode { get; set; }
    public string? PermissionCode { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveApiActionInput
{
    public Guid Id { get; set; }
    public string? Name { get; set; }
    public string? PermissionCode { get; set; }
    public bool Enabled { get; set; } = true;
}

