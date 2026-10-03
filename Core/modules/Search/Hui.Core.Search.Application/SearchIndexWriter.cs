using Hui.Core.Search.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Search;

public sealed class SearchIndexWriter(ISqlSugarClient db) : ISearchIndexWriter, ITransientDependency
{
    public Task UpsertAsync(SearchIndexDocumentInput input) => UpsertManyAsync([input]);

    public async Task UpsertManyAsync(IReadOnlyCollection<SearchIndexDocumentInput> inputs)
    {
        if (inputs.Count == 0) return;

        var now = DateTime.UtcNow;
        var rows = inputs.Select(input =>
        {
            if (!SearchContentTypes.IsValid(input.ContentType))
                throw new UserFriendlyException("不支持的搜索类型。");

            return new SearchDocument
            {
                ContentType = input.ContentType,
                ContentId = input.ContentId,
                Title = input.Title,
                Summary = input.Summary,
                Keywords = input.Keywords,
                SearchText = string.Join(' ', new[] { input.Title, input.Summary, input.Keywords, input.AuthorText }
                    .Where(x => !string.IsNullOrWhiteSpace(x))),
                Cover = input.Cover,
                AuthorId = input.AuthorId,
                AuthorText = input.AuthorText,
                PublishedAt = input.PublishedAt,
                UpdatedAt = now
            };
        }).ToList();

        await db.Storageable(rows)
            .WhereColumns(x => new { x.ContentType, x.ContentId })
            .ExecuteCommandAsync();
    }

    public Task RemoveAsync(string contentType, Guid contentId) => db.Deleteable<SearchDocument>()
        .Where(x => x.ContentType == contentType && x.ContentId == contentId)
        .ExecuteCommandAsync();

    public Task RemoveManyAsync(string contentType, IReadOnlyCollection<Guid> contentIds)
    {
        if (contentIds.Count == 0) return Task.CompletedTask;
        return db.Deleteable<SearchDocument>()
            .Where(x => x.ContentType == contentType && contentIds.Contains(x.ContentId))
            .ExecuteCommandAsync();
    }
}
