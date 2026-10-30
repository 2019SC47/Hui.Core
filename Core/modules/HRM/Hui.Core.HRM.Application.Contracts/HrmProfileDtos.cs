namespace Hui.Core.HRM;

public sealed class HrmMyProfileDto
{
    public Guid Id { get; set; }
    public string EmployeeNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? DeptName { get; set; }
    public string? JobTitle { get; set; }
    public short State { get; set; }
    public DateTime? JoinedAt { get; set; }
    public DateTime? LeftAt { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public HrmMyAssignmentDto? CurrentAssignment { get; set; }
    public int AssignmentCount { get; set; }
    public int ContractCount { get; set; }
}

public sealed class HrmMyAssignmentDto
{
    public Guid Id { get; set; }
    public string DeptName { get; set; } = string.Empty;
    public string? JobTitle { get; set; }
    public DateTime EffectiveFrom { get; set; }
    public DateTime? EffectiveTo { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class HrmMyContractAttachmentDto
{
    public Guid FileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
}

public sealed class HrmMyContractDto
{
    public Guid Id { get; set; }
    public string ContractNo { get; set; } = string.Empty;
    public string ContractType { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public DateTime? SignedDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public List<HrmMyContractAttachmentDto> Attachments { get; set; } = [];
}
