using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA.Admin;

public sealed class OaOfficialDocumentAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? Direction { get; set; }
    public string? Status { get; set; }
    public string? ArchiveStatus { get; set; }
}

public sealed class CreateOaOfficialDocumentInput
{
    [Required, StringLength(16)] public string Direction { get; set; } = "OUTGOING";
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
}

public sealed class CreateOaOfficialRevisionInput
{
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [Required] public string Content { get; set; } = string.Empty;
}

public sealed class IssueOaOfficialDocumentInput
{
    public Guid RevisionId { get; set; }
    [Required, StringLength(80)] public string DocumentNo { get; set; } = string.Empty;
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class ArchiveOaOfficialDocumentInput
{
    public Guid CommandId { get; set; }
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
}

public sealed class CreateOaCirculationInput
{
    public Guid RevisionId { get; set; }
    [StringLength(200)] public string? Title { get; set; }
    public DateTime? DueAt { get; set; }
    public List<Guid> RecipientUserIds { get; set; } = [];
}

public sealed class OaOfficialRevisionDto
{
    public Guid Id { get; set; }
    public Guid DocumentId { get; set; }
    public int VersionNo { get; set; }
    public string Content { get; set; } = string.Empty;
    public string Checksum { get; set; } = string.Empty;
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class OaOfficialDocumentAdminDto
{
    public Guid Id { get; set; }
    public string Direction { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? DocumentNo { get; set; }
    public Guid? CurrentRevisionId { get; set; }
    public Guid? IssuedRevisionId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string ArchiveStatus { get; set; } = string.Empty;
    public int Revision { get; set; }
    public DateTime? IssuedAt { get; set; }
    public DateTime? ArchivedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public OaOfficialRevisionDto? CurrentRevision { get; set; }
}
