using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;

namespace Hui.Core.Search;

public sealed class SearchQuery : PageRequest
{
    [Required, StringLength(100)]
    public string Keyword { get; set; } = string.Empty;

    [StringLength(20)]
    public string? ContentType { get; set; }
}

public sealed class SearchItemDto
{
    public Guid Id { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string? Cover { get; set; }
    public Guid? AuthorId { get; set; }
    public string? Author { get; set; }
    public DateTime Time { get; set; }
}

public sealed class SearchHistoryDto
{
    public string Keyword { get; set; } = string.Empty;
    public DateTime SearchedAt { get; set; }
}

public sealed class HotSearchDto
{
    public string Keyword { get; set; } = string.Empty;
    public int Count { get; set; }
}
