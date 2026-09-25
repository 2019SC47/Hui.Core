namespace Hui.Core.System.Dicts;

public sealed class DictTypeDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveDictTypeInput
{
    public Guid? Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class DictItemDto
{
    public Guid Id { get; set; }
    public Guid TypeId { get; set; }
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveDictItemInput
{
    public Guid? Id { get; set; }
    public Guid TypeId { get; set; }
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

