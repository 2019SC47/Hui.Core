using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaSupplyOptionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public decimal BalanceQty { get; set; }
}

public sealed class OaSupplyRequestQuery : PageRequest
{
    public short? Status { get; set; }
    public string? ExecutionStatus { get; set; }
}

public sealed class SaveOaSupplyRequestInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(1000)] public string Purpose { get; set; } = string.Empty;
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [MinLength(1), MaxLength(200)] public List<SaveOaSupplyRequestItemInput> Items { get; set; } = [];
}

public sealed class SaveOaSupplyRequestItemInput
{
    public Guid SupplyId { get; set; }
    [Range(typeof(decimal), "0.0001", "99999999999999.9999")] public decimal Quantity { get; set; }
}

public sealed class SubmitOaSupplyRequestInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class OaSupplyRequestItemDto
{
    public Guid Id { get; set; }
    public int LineNo { get; set; }
    public Guid SupplyId { get; set; }
    public string SupplyCode { get; set; } = string.Empty;
    public string SupplyName { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public decimal IssuedQuantity { get; set; }
}

public class OaSupplyRequestDto
{
    public Guid Id { get; set; }
    public string RequestNo { get; set; } = string.Empty;
    public string Purpose { get; set; } = string.Empty;
    public short Status { get; set; }
    public string ExecutionStatus { get; set; } = string.Empty;
    public Guid? WorkflowInstanceId { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? CanceledAt { get; set; }
    public DateTime? IssuedAt { get; set; }
    public Guid? IssuedBy { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<OaSupplyRequestItemDto> Items { get; set; } = [];
}
