using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.OA;

public sealed class OaKnowledgeDocumentQuery : PageRequest
{
    public string? Keyword { get; set; }
    public Guid? ProjectId { get; set; }
    public string? Status { get; set; }
}

public sealed class CreateOaKnowledgeDocumentInput
{
    public Guid? ProjectId { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    [Required, StringLength(20)] public string Visibility { get; set; } = "TEAM";
}

public sealed class OaKnowledgeDocumentDto
{
    public Guid Id { get; set; }
    public Guid? ProjectId { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid? CurrentVersionId { get; set; }
    public string Visibility { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int Revision { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public Guid? UpdatedBy { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public OaKnowledgeVersionDto? CurrentVersion { get; set; }
}

public sealed class OaKnowledgeVersionQuery : PageRequest
{
}

public sealed class CreateOaKnowledgeVersionInput
{
    [Range(0, int.MaxValue)] public int ExpectedRevision { get; set; }
    [Required] public string Content { get; set; } = string.Empty;
    [StringLength(500)] public string? VersionNote { get; set; }
}

public sealed class OaKnowledgeVersionDto
{
    public Guid Id { get; set; }
    public Guid DocumentId { get; set; }
    public int VersionNo { get; set; }
    public string Content { get; set; } = string.Empty;
    public string Checksum { get; set; } = string.Empty;
    public string? VersionNote { get; set; }
    public Guid CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
}
