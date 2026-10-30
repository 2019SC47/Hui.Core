using Hui.Core.Paging;

namespace Hui.Core.SRM.Admin;

public sealed class SrmAttachmentInput
{
    public Guid FileId { get; set; }
    public int SortOrder { get; set; }
}

public sealed class SaveQualificationInput
{
    public Guid? Id { get; set; }
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public Guid SupplierId { get; set; }
    public string Category { get; set; } = "";
    public string Name { get; set; } = "";
    public DateTime EffectiveFrom { get; set; }
    public DateTime? ValidUntil { get; set; }
    public string? Remark { get; set; }
    public List<SrmAttachmentInput>? Attachments { get; set; }
}

public sealed class SrmQualificationQuery : PageRequest
{
    public Guid? SupplierId { get; set; }
    public string? Keyword { get; set; }
    public string? ExpireState { get; set; }
}

public sealed class SrmSupplierOptionDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
}

public sealed class SrmAttachmentDto
{
    public Guid FileId { get; set; }
    public string FileName { get; set; } = "";
    public long FileSize { get; set; }
    public int SortOrder { get; set; }
}

public class SrmQualificationDto
{
    public Guid Id { get; set; }
    public Guid SupplierId { get; set; }
    public string SupplierCode { get; set; } = "";
    public string SupplierName { get; set; } = "";
    public string Category { get; set; } = "";
    public string Name { get; set; } = "";
    public string Status { get; set; } = "";
    public DateTime EffectiveFrom { get; set; }
    public DateTime? ValidUntil { get; set; }
    public string ExpireState { get; set; } = "";
    public string? Remark { get; set; }
    public int Revision { get; set; }
    public int AttachmentCount { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SrmQualificationDetailDto : SrmQualificationDto
{
    public List<SrmAttachmentDto> Attachments { get; set; } = [];
}

public sealed class SrmQualificationCommandResult
{
    public Guid Id { get; set; }
    public int Revision { get; set; }
    public bool Replayed { get; set; }
}

public sealed class SaveReviewDraftInput
{
    public Guid? Id { get; set; }
    public Guid SupplierId { get; set; }
    public string Summary { get; set; } = "";
    public string? Conclusion { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class SrmReviewDraftQuery : PageRequest
{
    public Guid? SupplierId { get; set; }
    public string? Keyword { get; set; }
}

public sealed class SrmReviewDraftDto
{
    public Guid Id { get; set; }
    public Guid SupplierId { get; set; }
    public string SupplierCode { get; set; } = "";
    public string SupplierName { get; set; } = "";
    public Guid ReviewerUserId { get; set; }
    public string? ReviewerName { get; set; }
    public string Summary { get; set; } = "";
    public string? Conclusion { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}
