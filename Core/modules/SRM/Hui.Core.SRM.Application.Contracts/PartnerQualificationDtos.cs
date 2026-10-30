using Hui.Core.Paging;

namespace Hui.Core.SRM.Partner;

public sealed class PartnerQualificationQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? ExpireState { get; set; }
}

public class PartnerQualificationDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public string Category { get; set; } = "";
    public DateTime EffectiveFrom { get; set; }
    public DateTime? ValidUntil { get; set; }
    public string ExpireState { get; set; } = "";
    public int AttachmentCount { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class PartnerQualificationDetailDto : PartnerQualificationDto
{
    public List<PartnerAttachmentDto> Attachments { get; set; } = [];
}

public sealed class PartnerAttachmentDto
{
    public Guid FileId { get; set; }
    public string FileName { get; set; } = "";
    public long FileSize { get; set; }
    public int SortOrder { get; set; }
}
