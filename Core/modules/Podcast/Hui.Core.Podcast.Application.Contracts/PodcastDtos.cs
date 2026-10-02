using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Podcast;

public sealed class PodcastQuery : PageRequest
{
    public Guid? CategoryId { get; set; }
    public string? Keyword { get; set; }
}

public sealed class PodcastCategoryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
}

public class PodcastDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid AuthorId { get; set; }
    public string Author { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public string? Description { get; set; }
    public Guid? CategoryId { get; set; }
    public short Status { get; set; }

    public int EpisodeCount { get; set; }
    public int SubscribeCount { get; set; }
    public bool Subscribed { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public sealed class PodcastDetailDto : PodcastDto
{
    public DateTime? PublishedAt { get; set; }
}

public sealed class PodcastEpisodeQuery : PageRequest
{
}

public sealed class PodcastEpisodeDto
{
    public Guid Id { get; set; }
    public Guid PodcastId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DurationSeconds { get; set; }
    public short Status { get; set; }

    public string AudioUrl { get; set; } = string.Empty;
    public DateTime? PublishDate { get; set; }
    public int PlayCount { get; set; }
    public int Sort { get; set; }
}

public sealed class SavePodcastInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    [StringLength(1024)] public string? Cover { get; set; }
    public string? Description { get; set; }
    public Guid? CategoryId { get; set; }
    public short Status { get; set; } = PodcastStatuses.Draft;
}

public sealed class SavePodcastEpisodeInput
{
    public Guid? Id { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    [Required, StringLength(1024)] public string AudioUrl { get; set; } = string.Empty;
    public int DurationSeconds { get; set; }
    public int Sort { get; set; }
    public short Status { get; set; } = PodcastStatuses.Draft;
}

public sealed class TogglePodcastSubscribeDto
{
    public bool Active { get; set; }
    public int Count { get; set; }
}
