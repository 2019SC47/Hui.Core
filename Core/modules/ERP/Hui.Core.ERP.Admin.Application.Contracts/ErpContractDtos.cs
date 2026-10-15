using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;
using Hui.Core.DataExport;

namespace Hui.Core.ERP.Admin;

public sealed class ErpContractQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? ContractType { get; set; }
    public string? CounterpartyType { get; set; }
    public Guid? CounterpartyId { get; set; }
    public string? Status { get; set; }
}

public sealed class CreateErpContractInput
{
    [Required, StringLength(20)] public string ContractType { get; set; } = string.Empty;
    [Required, StringLength(20)] public string CounterpartyType { get; set; } = string.Empty;
    public Guid CounterpartyId { get; set; }
    public Guid? ProjectId { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    [Range(typeof(decimal), "0", "999999999999999999.99")] public decimal TotalAmount { get; set; }
    [Required, StringLength(3)] public string CurrencyCode { get; set; } = "CNY";
}

public sealed class CreateErpContractVersionInput
{
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [Required] public string Terms { get; set; } = string.Empty;
    [Range(typeof(decimal), "0", "999999999999999999.99")] public decimal Amount { get; set; }
}

public sealed class SignErpContractInput
{
    public Guid VersionId { get; set; }
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class ErpContractVersionDto
{
    public Guid Id { get; set; }
    public Guid ContractId { get; set; }
    public int VersionNo { get; set; }
    public string Terms { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Checksum { get; set; } = string.Empty;
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
}

[ExportModel]
public sealed class ErpContractDto
{
    public Guid Id { get; set; }
    public string DocumentNo { get; set; } = string.Empty;
    public string ContractType { get; set; } = string.Empty;
    public string CounterpartyType { get; set; } = string.Empty;
    public Guid CounterpartyId { get; set; }
    public string CounterpartyCode { get; set; } = string.Empty;
    public string CounterpartyName { get; set; } = string.Empty;
    public Guid? ProjectId { get; set; }
    public string? ProjectNo { get; set; }
    public string? ProjectName { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid? CurrentVersionId { get; set; }
    public Guid? SignedVersionId { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    [ExportColumn(NumberFormat = "0.00")]
    public decimal TotalAmount { get; set; }
    public string CurrencyCode { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    [ExportIgnore]
    public int Revision { get; set; }
    public DateTime? SignedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public ErpContractVersionDto? CurrentVersion { get; set; }
}
