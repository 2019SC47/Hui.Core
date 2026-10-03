using Hui.Core.Paging;
using Hui.Core.Search.Entities;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Search;

public sealed class SearchService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<SearchItemDto>> SearchAsync(SearchQuery input, Guid? userId)
    {
        var keyword = input.Keyword.Trim();
        if (string.IsNullOrWhiteSpace(keyword)) throw new UserFriendlyException("搜索关键词不能为空。");

        var contentType = NormalizeContentType(input.ContentType);
        var query = db.Queryable<SearchDocument>()
            .WhereIF(contentType != null, x => x.ContentType == contentType)
            .Where(x => x.SearchText.Contains(keyword))
            .OrderBy(x => x.PublishedAt, OrderByType.Desc)
            .OrderBy(x => x.ContentId, OrderByType.Desc)
            .Select(x => new SearchItemDto
            {
                Id = x.ContentId,
                Type = x.ContentType,
                Title = x.Title,
                Summary = x.Summary,
                Cover = x.Cover,
                AuthorId = x.AuthorId,
                Author = x.AuthorText,
                Time = x.PublishedAt
            });

        var result = await ToPageAsync(query, input.PageIndex, input.PageSize);
        await FillAuthorsAsync(result.Items);
        NormalizeItems(result.Items);

        if (userId.HasValue)
        {
            await db.Storageable(new SearchHistory
            {
                UserId = userId.Value,
                Keyword = keyword,
                SearchedAt = DateTime.UtcNow
            }).WhereColumns(x => new { x.UserId, x.Keyword }).ExecuteCommandAsync();
        }

        return result;
    }

    public Task<List<SearchHistoryDto>> GetHistoryAsync(Guid userId, int limit) => db.Queryable<SearchHistory>()
        .Where(x => x.UserId == userId)
        .OrderBy(x => x.SearchedAt, OrderByType.Desc)
        .Take(limit)
        .Select(x => new SearchHistoryDto
        {
            Keyword = x.Keyword,
            SearchedAt = x.SearchedAt
        })
        .ToListAsync();

    public Task ClearHistoryAsync(Guid userId) => db.Deleteable<SearchHistory>()
        .Where(x => x.UserId == userId)
        .ExecuteCommandAsync();

    public async Task<List<HotSearchDto>> GetHotAsync(int limit)
    {
        var rows = await db.Queryable<SearchHistory>()
            .GroupBy(x => x.Keyword)
            .OrderBy(x => SqlFunc.AggregateCount(x.UserId), OrderByType.Desc)
            .OrderBy(x => SqlFunc.AggregateMax(x.SearchedAt), OrderByType.Desc)
            .Select(x => new HotSearchDto
            {
                Keyword = x.Keyword,
                Count = SqlFunc.AggregateCount(x.UserId)
            })
            .Take(limit)
            .ToListAsync();
        return rows;
    }

    public async Task<List<string>> GetSuggestionsAsync(string keyword, int limit)
    {
        var value = keyword.Trim();
        if (string.IsNullOrWhiteSpace(value)) return [];

        var history = await db.Queryable<SearchHistory>()
            .Where(x => x.Keyword.Contains(value))
            .GroupBy(x => x.Keyword)
            .OrderBy(x => SqlFunc.AggregateMax(x.SearchedAt), OrderByType.Desc)
            .Select(x => x.Keyword)
            .Take(limit)
            .ToListAsync();
        if (history.Count >= limit) return history;

        var titles = await db.Queryable<SearchDocument>()
            .Where(x => x.Title.Contains(value))
            .OrderBy(x => x.PublishedAt, OrderByType.Desc)
            .Select(x => x.Title)
            .Take(limit - history.Count)
            .ToListAsync();
        return history.Concat(titles)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(limit)
            .ToList();
    }

    private static async Task<PageResult<SearchItemDto>> ToPageAsync(
        ISugarQueryable<SearchItemDto> query,
        int pageIndex,
        int pageSize)
    {
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(pageIndex, pageSize, total);
        return new PageResult<SearchItemDto>(items, total.Value, pageIndex, pageSize);
    }

    private async Task FillAuthorsAsync(IReadOnlyList<SearchItemDto> items)
    {
        var authorIds = items
            .Where(x => x.AuthorId.HasValue && string.IsNullOrWhiteSpace(x.Author))
            .Select(x => x.AuthorId!.Value)
            .Distinct()
            .ToArray();
        if (authorIds.Length == 0) return;

        var users = await db.Queryable<SUser>()
            .Where(x => authorIds.Contains(x.Id))
            .Select(x => new SUser { Id = x.Id, Account = x.Account })
            .ToListAsync();
        var infos = await db.Queryable<SUserInfo>()
            .Where(x => authorIds.Contains(x.UserId))
            .Select(x => new SUserInfo
            {
                UserId = x.UserId,
                Name = x.Name,
                Nickname = x.Nickname
            })
            .ToListAsync();
        var userMap = users.ToDictionary(x => x.Id, x => x.Account);
        var infoMap = infos.ToDictionary(x => x.UserId);

        foreach (var item in items.Where(x => x.AuthorId.HasValue && string.IsNullOrWhiteSpace(x.Author)))
        {
            var authorId = item.AuthorId!.Value;
            infoMap.TryGetValue(authorId, out var info);
            userMap.TryGetValue(authorId, out var account);
            item.Author = info?.Nickname ?? info?.Name ?? account;
        }
    }

    private static void NormalizeItems(IReadOnlyList<SearchItemDto> items)
    {
        foreach (var item in items)
        {
            item.Title = Compact(item.Title, 80) ?? string.Empty;
            item.Summary = Compact(item.Summary, 240);
        }
    }

    private static string? Compact(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var text = value.Trim();
        return text.Length <= maxLength ? text : text[..maxLength] + "…";
    }

    private static string? NormalizeContentType(string? contentType)
    {
        if (string.IsNullOrWhiteSpace(contentType)) return null;
        var value = contentType.Trim().ToLowerInvariant();
        if (!SearchContentTypes.IsValid(value)) throw new UserFriendlyException("不支持的搜索类型。");
        return value;
    }
}
