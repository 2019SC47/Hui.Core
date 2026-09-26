using Hui.Core.Game.Entities;
using Hui.Core.Mall;
using Hui.Core.Mall.Entities;
using Hui.Core.Paging;
using Hui.Core.Podcast;
using Hui.Core.Podcast.Entities;
using Hui.Core.Recommend.Entities;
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
        PageResult<SearchItemDto> result;

        if (contentType != null)
        {
            result = await SearchByTypeAsync(contentType, keyword, input.PageIndex, input.PageSize);
        }
        else
        {
            result = await SearchAllAsync(keyword, input.PageIndex, input.PageSize);
        }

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

        var remaining = limit - history.Count;
        var titles = await db.Queryable<RecommendItem>()
            .Where(x => x.Enabled && x.Title != null && x.Title.Contains(value))
            .OrderBy(x => x.HotScore, OrderByType.Desc)
            .OrderBy(x => x.PublishedAt, OrderByType.Desc)
            .Select(x => x.Title!)
            .Take(remaining * 2)
            .ToListAsync();
        return history.Concat(titles)
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(limit)
            .ToList();
    }

    private async Task<PageResult<SearchItemDto>> SearchAllAsync(string keyword, int pageIndex, int pageSize)
    {
        var take = checked(pageIndex * pageSize);
        var recommend = await SearchRecommendAsync(keyword, null, 1, take);
        var users = await SearchUsersAsync(keyword, 1, take);
        var podcasts = await SearchPodcastsAsync(keyword, 1, take);
        var games = await SearchGamesAsync(keyword, 1, take);
        var mall = await SearchMallAsync(keyword, 1, take);

        var skip = (pageIndex - 1) * pageSize;
        var items = recommend.Items
            .Concat(users.Items)
            .Concat(podcasts.Items)
            .Concat(games.Items)
            .Concat(mall.Items)
            .OrderByDescending(x => x.Time)
            .ThenBy(x => x.Type)
            .ThenBy(x => x.Title)
            .Skip(skip)
            .Take(pageSize)
            .ToList();

        var total = recommend.TotalCount + users.TotalCount + podcasts.TotalCount + games.TotalCount + mall.TotalCount;
        return new PageResult<SearchItemDto>(items, total, pageIndex, pageSize);
    }

    private Task<PageResult<SearchItemDto>> SearchByTypeAsync(string contentType, string keyword, int pageIndex, int pageSize)
    {
        if (SearchContentTypes.IsRecommendIndexed(contentType))
            return SearchRecommendAsync(keyword, contentType, pageIndex, pageSize);

        return contentType switch
        {
            SearchContentTypes.User => SearchUsersAsync(keyword, pageIndex, pageSize),
            SearchContentTypes.Podcast => SearchPodcastsAsync(keyword, pageIndex, pageSize),
            SearchContentTypes.Game => SearchGamesAsync(keyword, pageIndex, pageSize),
            SearchContentTypes.Mall => SearchMallAsync(keyword, pageIndex, pageSize),
            _ => throw new UserFriendlyException("不支持的搜索类型。")
        };
    }

    private async Task<PageResult<SearchItemDto>> SearchRecommendAsync(
        string keyword,
        string? contentType,
        int pageIndex,
        int pageSize)
    {
        var query = db.Queryable<RecommendItem>()
            .Where(x => x.Enabled)
            .Where(x => x.ContentType == SearchContentTypes.Blog ||
                        x.ContentType == SearchContentTypes.Forum ||
                        x.ContentType == SearchContentTypes.Space ||
                        x.ContentType == SearchContentTypes.Video)
            .WhereIF(contentType != null, x => x.ContentType == contentType)
            .Where(x => x.Title!.Contains(keyword) || x.Summary!.Contains(keyword))
            .OrderBy(x => x.PublishedAt, OrderByType.Desc)
            .Select(x => new SearchItemDto
            {
                Id = x.ContentId,
                Type = x.ContentType,
                Title = x.Title ?? x.Summary ?? string.Empty,
                Summary = x.Summary,
                Cover = x.Cover,
                AuthorId = x.AuthorId,
                Time = x.PublishedAt
            });
        return await ToPageAsync(query, pageIndex, pageSize);
    }

    private async Task<PageResult<SearchItemDto>> SearchUsersAsync(string keyword, int pageIndex, int pageSize)
    {
        var query = db.Queryable<SUser, SUserInfo>((user, info) => new object[]
            {
                JoinType.Left, user.Id == info.UserId
            })
            .Where((user, info) => user.State == 1)
            .Where((user, info) =>
                user.Account.Contains(keyword) || user.LoginName.Contains(keyword) ||
                info.Name!.Contains(keyword) || info.Nickname!.Contains(keyword) || info.NameEn!.Contains(keyword))
            .OrderBy((user, info) => user.CreatedAt, OrderByType.Desc)
            .Select((user, info) => new SearchItemDto
            {
                Id = user.Id,
                Type = SearchContentTypes.User,
                Title = info.Nickname ?? info.Name ?? user.Account,
                Summary = info.Bio,
                Cover = info.Avatar,
                AuthorId = user.Id,
                Author = info.Nickname ?? info.Name ?? user.Account,
                Time = user.CreatedAt
            });
        return await ToPageAsync(query, pageIndex, pageSize);
    }

    private async Task<PageResult<SearchItemDto>> SearchPodcastsAsync(string keyword, int pageIndex, int pageSize)
    {
        var query = db.Queryable<PodcastInfo>()
            .Where(x => x.Status == PodcastStatuses.Published)
            .Where(x => x.Title.Contains(keyword) || x.Description!.Contains(keyword))
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
            .OrderBy(x => x.PublishedAt, OrderByType.Desc)
            .Select(x => new SearchItemDto
            {
                Id = x.Id,
                Type = SearchContentTypes.Podcast,
                Title = x.Title,
                Summary = x.Description,
                Cover = x.Cover,
                AuthorId = x.AuthorId,
                Time = x.UpdatedAt ?? x.PublishedAt ?? x.CreatedAt
            });
        return await ToPageAsync(query, pageIndex, pageSize);
    }

    private async Task<PageResult<SearchItemDto>> SearchGamesAsync(string keyword, int pageIndex, int pageSize)
    {
        var query = db.Queryable<GameInfo>()
            .Where(x => x.Enabled)
            .Where(x =>
                x.Name.Contains(keyword) || x.NameEn!.Contains(keyword) || x.Description!.Contains(keyword) ||
                x.Developer!.Contains(keyword) || x.Publisher!.Contains(keyword))
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new SearchItemDto
            {
                Id = x.Id,
                Type = SearchContentTypes.Game,
                Title = x.Name,
                Summary = x.Description,
                Cover = x.Cover,
                Author = x.Developer,
                Time = x.UpdatedAt ?? x.CreatedAt
            });
        return await ToPageAsync(query, pageIndex, pageSize);
    }

    private async Task<PageResult<SearchItemDto>> SearchMallAsync(string keyword, int pageIndex, int pageSize)
    {
        var query = db.Queryable<MallProduct>()
            .Where(x => x.Status == MallProductStatuses.OnSale)
            .Where(x => x.Name.Contains(keyword) || x.Subtitle!.Contains(keyword) || x.DetailContent!.Contains(keyword))
            .OrderBy(x => x.Sort)
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new SearchItemDto
            {
                Id = x.Id,
                Type = SearchContentTypes.Mall,
                Title = x.Name,
                Summary = x.Subtitle,
                Cover = x.Cover,
                Time = x.UpdatedAt ?? x.CreatedAt
            });
        return await ToPageAsync(query, pageIndex, pageSize);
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
