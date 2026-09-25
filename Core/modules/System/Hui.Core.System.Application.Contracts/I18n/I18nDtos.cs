using Hui.Core.Paging;

namespace Hui.Core.System.I18n;

public sealed class I18nResourceQuery : PageRequest
{
    public string? SystemCode { get; set; }
    public string? Language { get; set; }
    public string? Keyword { get; set; }
}

public sealed class I18nResourceDto
{
    public Guid Id { get; set; }
    public string SystemCode { get; set; } = string.Empty;
    public string ResourceKey { get; set; } = string.Empty;
    public string Language { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public DateTime UpdatedAt { get; set; }
}

public sealed class SaveI18nResourceInput
{
    public Guid? Id { get; set; }
    public string SystemCode { get; set; } = string.Empty;
    public string ResourceKey { get; set; } = string.Empty;
    public string Language { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
}

public sealed class I18nVersionDto
{
    public string Version { get; set; } = string.Empty;
}
