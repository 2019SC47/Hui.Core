using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Feedback;

public sealed class CreateFeedbackInput
{
    [Required, MaxLength(64)]
    public string ProductCode { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string Type { get; set; } = string.Empty;

    [Required, MinLength(2), MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [Required, MinLength(5), MaxLength(4000)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(5)]
    public List<Guid> AttachmentFileIds { get; set; } = [];
}

public sealed class SupplementFeedbackInput
{
    [Required, MinLength(2), MaxLength(2000)]
    public string Message { get; set; } = string.Empty;

    [MaxLength(5)]
    public List<Guid> AttachmentFileIds { get; set; } = [];
}

public sealed class FeedbackQueryInput : PageRequest
{
    public string? ProductCode { get; set; }
    public string? Type { get; set; }
    public string? Status { get; set; }
}

public sealed class FeedbackAttachmentDto
{
    public Guid Id { get; set; }
    public Guid FileId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public string? ContentType { get; set; }
    public string DownloadUrl { get; set; } = string.Empty;
    public int SortOrder { get; set; }
}

public sealed class FeedbackEventDto
{
    public Guid Id { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public Guid ActorUserId { get; set; }
    public string ActorName { get; set; } = string.Empty;
    public string? PublicMessage { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class FeedbackListDto
{
    public Guid Id { get; set; }
    public string ProductCode { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public bool IsPublic { get; set; }
    public int VoteCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class FeedbackDetailDto
{
    public Guid Id { get; set; }
    public string ProductCode { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public Guid SubmitterUserId { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool IsPublic { get; set; }
    public int VoteCount { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public List<FeedbackAttachmentDto> Attachments { get; set; } = [];
    public List<FeedbackEventDto> Events { get; set; } = [];
}

public sealed class FeedbackBoardQueryInput : PageRequest
{
    public string? ProductCode { get; set; }
}

public sealed class FeedbackBoardItemDto
{
    public Guid Id { get; set; }
    public string ProductCode { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int VoteCount { get; set; }
    public bool VotedByMe { get; set; }
    public string SubmitterName { get; set; } = string.Empty;
    public DateTime? PublishedAt { get; set; }
}

public sealed class FeedbackBoardDetailDto
{
    public Guid Id { get; set; }
    public string ProductCode { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int VoteCount { get; set; }
    public bool VotedByMe { get; set; }
    public string SubmitterName { get; set; } = string.Empty;
    public DateTime? PublishedAt { get; set; }
}
