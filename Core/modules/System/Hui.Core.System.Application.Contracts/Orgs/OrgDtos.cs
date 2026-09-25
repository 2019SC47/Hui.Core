namespace Hui.Core.System.Orgs;

public sealed class OrgDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Type { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; }
    public string? Remark { get; set; }
}

public sealed class SaveOrgInput
{
    public Guid? Id { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Type { get; set; }
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
    public string? Remark { get; set; }
}

