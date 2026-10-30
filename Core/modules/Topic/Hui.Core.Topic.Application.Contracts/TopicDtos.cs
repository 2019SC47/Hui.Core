using System.ComponentModel.DataAnnotations;

namespace Hui.Core.Topic;

public sealed class TopicListQuery
{
    [StringLength(100)] public string? Keyword { get; set; }
    public bool FollowedOnly { get; set; }
    public DateTime? BeforeCreatedAt { get; set; }
    public Guid? BeforeId { get; set; }
    [Range(1, TopicLimits.MaxPageSize)] public int Limit { get; set; } = 20;
}

public sealed class TopicDto
{
    public Guid Id { get; set; }
    public Guid CreatorUserId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? CoverFileId { get; set; }
    public string Status { get; set; } = string.Empty;
    public long FollowerCount { get; set; }
    public long ContentCount { get; set; }
    public int Revision { get; set; }
    public bool Followed { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class TopicCursorResultDto
{
    public List<TopicDto> Items { get; set; } = [];
    public DateTime? NextBeforeCreatedAt { get; set; }
    public Guid? NextBeforeId { get; set; }
    public bool HasMore { get; set; }
}

public sealed class CreateTopicInput
{
    [Required, StringLength(64, MinimumLength = 2)] public string Code { get; set; } = string.Empty;
    [Required, StringLength(TopicLimits.MaxNameLength)] public string Name { get; set; } = string.Empty;
    [StringLength(TopicLimits.MaxDescriptionLength)] public string? Description { get; set; }
    public Guid? CoverFileId { get; set; }
}

public sealed class UpdateTopicInput
{
    [Required, StringLength(TopicLimits.MaxNameLength)] public string Name { get; set; } = string.Empty;
    [StringLength(TopicLimits.MaxDescriptionLength)] public string? Description { get; set; }
    public Guid? CoverFileId { get; set; }
    public int ExpectedRevision { get; set; }
}

public sealed class TopicBindingDto
{
    public Guid TopicId { get; set; }
    public string TargetType { get; set; } = string.Empty;
    public Guid TargetId { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class TopicContentQuery
{
    public DateTime? BeforeBoundAt { get; set; }
    public string? BeforeTargetType { get; set; }
    public Guid? BeforeTargetId { get; set; }
    [Range(1, TopicLimits.MaxPageSize)] public int Limit { get; set; } = 20;
}

public sealed class TopicContentDto
{
    public string TargetType { get; set; } = string.Empty;
    public Guid TargetId { get; set; }
    public string? Title { get; set; }
    public string? Summary { get; set; }
    public string? Cover { get; set; }
    public Guid AuthorId { get; set; }
    public DateTime ContentCreatedAt { get; set; }
    public DateTime BoundAt { get; set; }
}

public sealed class TopicContentCursorResultDto
{
    public List<TopicContentDto> Items { get; set; } = [];
    public DateTime? NextBeforeBoundAt { get; set; }
    public string? NextBeforeTargetType { get; set; }
    public Guid? NextBeforeTargetId { get; set; }
    public bool HasMore { get; set; }
}

public sealed class TopicRecountInput
{
    [Required, StringLength(500)] public string Reason { get; set; } = string.Empty;
}
