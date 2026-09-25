namespace Hui.Core.System.Departments;

public sealed class DepartmentDto
{
    public Guid Id { get; set; }
    public Guid OrgId { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; }
    public string? Remark { get; set; }
}

public sealed class SaveDepartmentInput
{
    public Guid? Id { get; set; }
    public Guid OrgId { get; set; }
    public Guid? ParentId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
    public string? Remark { get; set; }
}
