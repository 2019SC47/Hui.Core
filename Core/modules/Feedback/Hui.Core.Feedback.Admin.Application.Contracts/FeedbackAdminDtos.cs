using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Feedback.Admin;

public sealed class FeedbackAdminQueryInput : PageRequest
{
    public string? ProductCode { get; set; }
    public string? Type { get; set; }
    public string? Status { get; set; }
    public string? Keyword { get; set; }
    public Guid? SubmitterUserId { get; set; }
    public Guid? AssigneeUserId { get; set; }
}

public sealed class AssignFeedbackInput
{
    [Required]
    public Guid AssigneeUserId { get; set; }
}

public sealed class ProcessFeedbackInput
{
    [Required, MaxLength(32)]
    public string ToStatus { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? PublicMessage { get; set; }

    [MaxLength(2000)]
    public string? InternalNote { get; set; }

    [Range(1, int.MaxValue)]
    public int ExpectedRevision { get; set; }
}

public sealed class FeedbackAdminAttachmentDto
{
    public Guid Id { get; set; }
    public Guid FileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public string? ContentType { get; set; }
    public string DownloadUrl { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class FeedbackAdminEventDto
{
    public Guid Id { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public Guid ActorUserId { get; set; }
    public string ActorUsername { get; set; } = string.Empty;
    public string ActorName { get; set; } = string.Empty;
    public string? PublicMessage { get; set; }
    public string? InternalNote { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class FeedbackAdminListDto
{
    public Guid Id { get; set; }
    public string ProductCode { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public Guid SubmitterUserId { get; set; }
    public string SubmitterUsername { get; set; } = string.Empty;
    public string SubmitterName { get; set; } = string.Empty;
    public Guid? AssigneeUserId { get; set; }
    public string? AssigneeName { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool IsPublic { get; set; }
    public int VoteCount { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class FeedbackAdminDetailDto
{
    public Guid Id { get; set; }
    public string ProductCode { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public Guid SubmitterUserId { get; set; }
    public string SubmitterUsername { get; set; } = string.Empty;
    public string SubmitterName { get; set; } = string.Empty;
    public Guid? AssigneeUserId { get; set; }
    public string? AssigneeName { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool IsPublic { get; set; }
    public int VoteCount { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public List<FeedbackAdminAttachmentDto> Attachments { get; set; } = [];
    public List<FeedbackAdminEventDto> Events { get; set; } = [];
}
