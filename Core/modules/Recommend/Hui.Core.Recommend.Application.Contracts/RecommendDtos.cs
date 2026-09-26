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
