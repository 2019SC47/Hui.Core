using Hui.Core.Paging;

namespace Hui.Core.Contract.Partner;

public sealed class PartnerContractQuery : PageRequest
{
    public string? Keyword { get; set; }
}

public class PartnerContractDto
{
    public Guid Id { get; set; }
    public string DocumentNo { get; set; } = "";
    public string Title { get; set; } = "";
    public int? VersionNo { get; set; }
    public string Status { get; set; } = "";
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public Guid CompanyId { get; set; }
    public string CompanyName { get; set; } = "";
    public int AttachmentCount { get; set; }
}

public sealed class PartnerContractDetailDto : PartnerContractDto
{
    public List<PartnerContractVersionDto> Versions { get; set; } = [];
}

public sealed class PartnerContractVersionDto
{
    public Guid VersionId { get; set; }
    public int VersionNo { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<PartnerAttachmentDto> Attachments { get; set; } = [];
}

public sealed class PartnerAttachmentDto
{
    public Guid FileId { get; set; }
    public string FileName { get; set; } = "";
    public long FileSize { get; set; }
    public int SortOrder { get; set; }
}
