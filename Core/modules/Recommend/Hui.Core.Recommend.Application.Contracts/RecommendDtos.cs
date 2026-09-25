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
    public string Reason { get; set; } = string.Empty;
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
