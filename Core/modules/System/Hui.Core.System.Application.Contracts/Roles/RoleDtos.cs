namespace Hui.Core.System.Roles;

public sealed class RoleDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool Enabled { get; set; }
    public List<Guid> FixedRoleIds { get; set; } = [];
    public List<string> PermCodes { get; set; } = [];
}

public sealed class SaveRoleInput
{
    public Guid? Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool Enabled { get; set; } = true;
    public List<Guid> FixedRoleIds { get; set; } = [];
    public List<string> PermCodes { get; set; } = [];
}

public sealed class FixedRoleDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
}

