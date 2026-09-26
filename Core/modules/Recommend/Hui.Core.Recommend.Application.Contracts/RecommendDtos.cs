using Hui.Core.Paging;

namespace Hui.Core.Recommend;

public sealed class RecommendFeedDto
{
    public List<RecommendItemDto> Items { get; set; } = [];
    public string? NextCursor { get; set; }
}

public sealed class RecommendItemDto
{
    public string ContentType { get; set; } = string.Empty;
    public Guid ContentId { get; set; }
    public string? Title { get; set; }
    public string? Summary { get; set; }
    public string? Cover { get; set; }
    public Guid? AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
    public DateTime PublishedAt { get; set; }
    public string Reason { get; set; } = string.Empty;
}

public sealed class UserContentActivityQuery : PageRequest
{
    public string? ContentType { get; set; }
}

public sealed class UserContentActivityCountDto
{
    public long TotalCount { get; set; }
    public Dictionary<string, long> ByType { get; set; } = [];
}

public sealed class UserContentActivityDto
{
    public string ContentType { get; set; } = string.Empty;
    public Guid ContentId { get; set; }
    public DateTime At { get; set; }
    public bool Available { get; set; }
    public string? Title { get; set; }
    public string? Summary { get; set; }
    public string? Cover { get; set; }
    public Guid? AuthorId { get; set; }
    public string? AuthorName { get; set; }
    public string? AuthorAvatar { get; set; }
    public DateTime? PublishedAt { get; set; }
    public int? ProgressSeconds { get; set; }
    public int? DurationSeconds { get; set; }
}

public sealed class FavoriteFolderDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsPublic { get; set; }
    public int Count { get; set; }
    public string? Cover { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class SaveFavoriteFolderInput
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsPublic { get; set; }
}

public sealed class AddFavoriteFolderItemInput
{
    public string ContentType { get; set; } = string.Empty;
    public Guid ContentId { get; set; }
}

public sealed class UserReplyQuery : PageRequest
{
    public string? ContentType { get; set; }
}

public sealed class UserReplyDto
{
    public Guid Id { get; set; }
    public string ContentType { get; set; } = string.Empty;
    public Guid TargetId { get; set; }
    public bool Available { get; set; }
    public string? TargetTitle { get; set; }
    public Guid? TargetAuthorId { get; set; }
    public string? TargetAuthorName { get; set; }
    public string? TargetAuthorAvatar { get; set; }
    public string Content { get; set; } = string.Empty;
    public int LikeCount { get; set; }
    public int ReplyCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class UserReplyCountDto
{
    public long TotalCount { get; set; }
    public Dictionary<string, long> ByType { get; set; } = [];
}

public sealed class UserDraftQuery : PageRequest
{
    public string? ContentType { get; set; }
}

public sealed class UserDraftDto
{
    public string ContentType { get; set; } = string.Empty;
    public Guid ContentId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string? Cover { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class UserDraftCountDto
{
    public long TotalCount { get; set; }
    public Dictionary<string, long> ByType { get; set; } = [];
}

public sealed class RecommendEventInput
{
    public string ContentType { get; set; } = string.Empty;
    public Guid ContentId { get; set; }
    public string EventType { get; set; } = string.Empty;
    public decimal? Value { get; set; }
}

public sealed class RecommendEventBatchInput
{
    public List<RecommendEventInput> Events { get; set; } = [];
}
