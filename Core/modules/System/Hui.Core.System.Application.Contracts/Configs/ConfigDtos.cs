namespace Hui.Core.System.Configs;

public sealed class ConfigDto
{
    public Guid Id { get; set; }
    public string ConfigKey { get; set; } = string.Empty;
    public string? ConfigValue { get; set; }
    public string? GroupCode { get; set; }
    public string? Description { get; set; }
    public bool IsPublic { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveConfigInput
{
    public Guid? Id { get; set; }
    public string ConfigKey { get; set; } = string.Empty;
    public string? ConfigValue { get; set; }
    public string? GroupCode { get; set; }
    public string? Description { get; set; }
    public bool IsPublic { get; set; }
    public bool Enabled { get; set; } = true;
}
