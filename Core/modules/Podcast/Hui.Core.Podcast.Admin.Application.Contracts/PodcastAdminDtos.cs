using Hui.Core.Paging;

namespace Hui.Core.Podcast.Admin;

public sealed class PodcastCategoryAdminDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SavePodcastCategoryInput
{
    public Guid? Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Sort { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class PodcastAdminQuery : PageRequest
{
    public string? Keyword { get; set; }
    public string? Status { get; set; }
    public Guid? CategoryId { get; set; }
}

public sealed class PodcastAdminDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Cover { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public Guid? CategoryId { get; set; }
    public int EpisodeCount { get; set; }
    public int PlayCount { get; set; }
    public int SubscribeCount { get; set; }
    public string? Description { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? PublishedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class SetPodcastAdminStatusInput
{
    public string Status { get; set; } = string.Empty;
}
