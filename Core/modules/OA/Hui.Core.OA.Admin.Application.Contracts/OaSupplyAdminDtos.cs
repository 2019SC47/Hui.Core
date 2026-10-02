using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA.Admin;

public sealed class OaSupplyAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public bool? Enabled { get; set; }
}

public sealed class SaveOaSupplyInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(50)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(150)] public string Name { get; set; } = string.Empty;
    [Required, StringLength(20)] public string Unit { get; set; } = string.Empty;
    public bool Enabled { get; set; } = true;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaSupplyAdminDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public decimal BalanceQty { get; set; }
    public bool Enabled { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class ReceiveOaSupplyInput
{
    [Range(typeof(decimal), "0.0001", "99999999999999.9999")] public decimal Quantity { get; set; }
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaSupplyRequestAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public short? Status { get; set; }
    public string? ExecutionStatus { get; set; }
}

public sealed class OaSupplyRequestAdminDto : OaSupplyRequestDto
{
    public Guid ApplicantUserId { get; set; }
    public Guid EmployeeId { get; set; }
    public string ApplicantName { get; set; } = string.Empty;
    public Guid DepartmentId { get; set; }
}

public sealed class IssueOaSupplyRequestInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [MinLength(1), MaxLength(200)] public List<IssueOaSupplyRequestItemInput> Items { get; set; } = [];
}

public sealed class IssueOaSupplyRequestItemInput
{
    public Guid RequestItemId { get; set; }
    [Range(typeof(decimal), "0.0001", "99999999999999.9999")] public decimal Quantity { get; set; }
}

public sealed class OaSupplyFlowQuery : PageRequest
{
    public Guid? SupplyId { get; set; }
    public string? Direction { get; set; }
}

public sealed class OaSupplyFlowDto
{
    public Guid Id { get; set; }
    public Guid SupplyId { get; set; }
    public string SupplyCode { get; set; } = string.Empty;
    public string SupplyName { get; set; } = string.Empty;
    public Guid? RequestItemId { get; set; }
    public string Direction { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public decimal BalanceAfter { get; set; }
    public Guid OperatorUserId { get; set; }
    public DateTime OccurredAt { get; set; }
}
