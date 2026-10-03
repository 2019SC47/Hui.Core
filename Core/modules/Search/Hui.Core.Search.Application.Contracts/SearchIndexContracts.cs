namespace Hui.Core.Search;

public sealed class SearchIndexDocumentInput
{
    public string ContentType { get; set; } = string.Empty;
    public Guid ContentId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string? Keywords { get; set; }
    public string? Cover { get; set; }
    public Guid? AuthorId { get; set; }
    public string? AuthorText { get; set; }
    public DateTime PublishedAt { get; set; }
}

public interface ISearchIndexWriter
{
    Task UpsertAsync(SearchIndexDocumentInput input);
    Task UpsertManyAsync(IReadOnlyCollection<SearchIndexDocumentInput> inputs);
    Task RemoveAsync(string contentType, Guid contentId);
    Task RemoveManyAsync(string contentType, IReadOnlyCollection<Guid> contentIds);
}
