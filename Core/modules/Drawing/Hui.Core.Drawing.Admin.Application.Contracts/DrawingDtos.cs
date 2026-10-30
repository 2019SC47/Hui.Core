using Hui.Core.Paging;

namespace Hui.Core.Drawing.Admin;

public sealed class DrawingAttachmentInput
{
    public Guid FileId { get; set; }
    public int SortOrder { get; set; }
}

public sealed class SaveDrawingInput
{
    public Guid? Id { get; set; }
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public Guid MaterialId { get; set; }
    public string? DrawingNo { get; set; }
    public string? Note { get; set; }
    public List<DrawingAttachmentInput>? Attachments { get; set; }
}

public sealed class ReviseDrawingInput
{
    public Guid CommandId { get; set; }
    public int ExpectedRevision { get; set; }
    public string? Note { get; set; }
    public List<DrawingAttachmentInput>? Attachments { get; set; }
}

public sealed class DrawingQuery : PageRequest
{
    public Guid? MaterialId { get; set; }
    public string? Keyword { get; set; }
    public string? Status { get; set; }
}

public sealed class DrawingAttachmentDto
{
    public Guid FileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public int SortOrder { get; set; }
}

public sealed class DrawingRevisionDto
{
    public Guid Id { get; set; }
    public int RevisionNo { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Note { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<DrawingAttachmentDto> Attachments { get; set; } = [];
}

public class DrawingSheetDto
{
    public Guid Id { get; set; }
    public Guid MaterialId { get; set; }
    public string DrawingNo { get; set; } = string.Empty;
    public string MaterialCode { get; set; } = string.Empty;
    public string MaterialName { get; set; } = string.Empty;
    public string? Specification { get; set; }
    public int Revision { get; set; }
    public int RevisionNo { get; set; }
    public string Status { get; set; } = string.Empty;
    public int AttachmentCount { get; set; }
    public string? Note { get; set; }
    public Guid CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class DrawingSheetDetailDto : DrawingSheetDto
{
    public List<DrawingRevisionDto> Revisions { get; set; } = [];
}

public sealed class DrawingCommandResult
{
    public Guid Id { get; set; }
    public int Revision { get; set; }
    public int RevisionNo { get; set; }
    public string Status { get; set; } = "draft";
    public bool Replayed { get; set; }
}
