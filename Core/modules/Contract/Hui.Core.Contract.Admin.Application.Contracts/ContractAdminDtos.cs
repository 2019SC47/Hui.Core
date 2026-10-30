using Hui.Core.Paging;

namespace Hui.Core.Contract.Admin;

public sealed class ContractQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? CounterpartyType { get; set; }
    public string? Status { get; set; }
}

public sealed class ContractVersionAttachmentInput
{
    public Guid FileId { get; set; }
    public int SortOrder { get; set; }
}

public sealed class SaveVersionAttachmentsInput
{
    public List<ContractVersionAttachmentInput>? Attachments { get; set; }
}

public sealed class ContractVersionDto
{
    public Guid VersionId { get; set; }
    public int VersionNo { get; set; }
    public string Terms { get; set; } = "";
    public decimal Amount { get; set; }
    public string Checksum { get; set; } = "";
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<ContractAttachmentDto> Attachments { get; set; } = [];
}

public sealed class ContractAttachmentDto
{
    public Guid FileId { get; set; }
    public string FileName { get; set; } = "";
    public long FileSize { get; set; }
    public int SortOrder { get; set; }
}

public class ContractDto
{
    public Guid Id { get; set; }
    public string DocumentNo { get; set; } = "";
    public string Title { get; set; } = "";
    public string ContractType { get; set; } = "";
    public string CounterpartyType { get; set; } = "";
    public Guid CounterpartyId { get; set; }
    public string Status { get; set; } = "";
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public decimal TotalAmount { get; set; }
    public string CurrencyCode { get; set; } = "";
    public Guid? CurrentVersionId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class ContractDetailDto : ContractDto
{
    public List<ContractVersionDto> Versions { get; set; } = [];
}

public sealed class ContractGrantQuery : PageRequest
{
}

public sealed class ContractGrantDto
{
    public Guid Id { get; set; }
    public Guid ContractId { get; set; }
    public Guid CompanyId { get; set; }
    public string CompanyName { get; set; } = "";
    public string Status { get; set; } = "";
    public DateTime? ExpiresAt { get; set; }
    public bool Expired { get; set; }
    public int Revision { get; set; }
    public Guid GrantedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveContractGrantInput
{
    public Guid CommandId { get; set; }
    public Guid CompanyId { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class ContractGrantCommandResult
{
    public Guid Id { get; set; }
    public int Revision { get; set; }
    public bool Replayed { get; set; }
}

public sealed class RevokeContractGrantInput
{
    public Guid CompanyId { get; set; }
    public int ExpectedRevision { get; set; }
}
