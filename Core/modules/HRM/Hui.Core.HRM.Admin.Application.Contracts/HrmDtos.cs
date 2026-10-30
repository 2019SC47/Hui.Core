using Hui.Core.Paging;

namespace Hui.Core.HRM.Admin;

public sealed class HrmEmployeeQuery : PageRequest
{
    public string? Keyword { get; set; }
    public Guid? DeptId { get; set; }
    public short? State { get; set; }
}

public sealed class HrmEmployeeOptionQuery : PageRequest
{
    public string? Keyword { get; set; }
    public bool? IncludeLeft { get; set; }
}

public sealed class HrmAssignmentQuery : PageRequest
{
    public string? Status { get; set; }
}

public sealed class HrmContractQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? Status { get; set; }
    public string? ContractType { get; set; }
}

public sealed class HrmAttachmentInput
{
    public Guid FileId { get; set; }
    public int SortOrder { get; set; }
}

public sealed class SaveHrmAssignmentInput
{
    public Guid? Id { get; set; }
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public Guid EmployeeId { get; set; }
    public Guid DeptId { get; set; }
    public string? JobTitle { get; set; }
    public DateTime EffectiveFrom { get; set; }
    public DateTime? EffectiveTo { get; set; }
    public string? ChangeReason { get; set; }
}

public sealed class ActivateHrmAssignmentInput
{
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class ChangeHrmContractStatusInput
{
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class SaveHrmContractInput
{
    public Guid? Id { get; set; }
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public Guid EmployeeId { get; set; }
    public string? ContractNo { get; set; }
    public string? ContractType { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public DateTime? SignedDate { get; set; }
    public List<HrmAttachmentInput>? Attachments { get; set; }
}

public class HrmEmployeeDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string EmployeeNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid DeptId { get; set; }
    public string? DeptName { get; set; }
    public string? JobTitle { get; set; }
    public short State { get; set; }
    public DateTime? JoinedAt { get; set; }
    public DateTime? LeftAt { get; set; }
}

public sealed class HrmEmployeeDetailDto : HrmEmployeeDto
{
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public HrmAssignmentDto? CurrentAssignment { get; set; }
    public int AssignmentCount { get; set; }
    public int ContractCount { get; set; }
}

public sealed class HrmAssignmentDto
{
    public Guid Id { get; set; }
    public Guid EmployeeId { get; set; }
    public Guid DeptId { get; set; }
    public string DeptName { get; set; } = string.Empty;
    public string? JobTitle { get; set; }
    public DateTime EffectiveFrom { get; set; }
    public DateTime? EffectiveTo { get; set; }
    public string? ChangeReason { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class HrmContractAttachmentDto
{
    public Guid FileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public int SortOrder { get; set; }
}

public sealed class HrmContractDto
{
    public Guid Id { get; set; }
    public Guid EmployeeId { get; set; }
    public string EmployeeNo { get; set; } = string.Empty;
    public string EmployeeName { get; set; } = string.Empty;
    public string ContractNo { get; set; } = string.Empty;
    public string ContractType { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public DateTime? SignedDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public int AttachmentCount { get; set; }
    public List<HrmContractAttachmentDto> Attachments { get; set; } = [];
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class HrmDepartmentDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid? ParentId { get; set; }
}

public sealed class HrmCommandResult
{
    public Guid Id { get; set; }
    public int Revision { get; set; }
    public string? Status { get; set; }
    public bool Replayed { get; set; }
}
