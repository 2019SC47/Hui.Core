using Hui.Core.Game.Entities;
using Hui.Core.Paging;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Game;

public sealed class GameService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<GameDto>> GetListAsync(GameQuery input, Guid? userId)
    {
        var keyword = input.Keyword?.Trim();
        var platform = input.Platform?.Trim().ToLowerInvariant();
        var currentUserId = userId ?? Guid.Empty;
        var hasUser = userId.HasValue;
        var query = db.Queryable<GameInfo>()
            .Where(x => x.Enabled)
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.Name.Contains(keyword!) || x.NameEn!.Contains(keyword!))
            .WhereIF(!string.IsNullOrWhiteSpace(platform), x => SqlFunc.Subqueryable<GamePlatform>()
                .Where(p => p.GameId == x.Id && p.Platform == platform).Any())
            .OrderBy(x => x.Score, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new GameDto
            {
                Id = x.Id,
                Name = x.Name,
                NameEn = x.NameEn,
                Cover = x.Cover,
                Banner = x.Banner,
                Developer = x.Developer,
                Publisher = x.Publisher,
                ReleaseDate = x.ReleaseDate,
                Score = x.Score,
                Followed = false
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        if (userId.HasValue && items.Count > 0)
        {
            var gameIds = items.Select(x => x.Id).ToList();
            var followedSet = (await db.Queryable<GameFollow>()
                .Where(f => f.UserId == userId.Value && gameIds.Contains(f.GameId))
                .Select(f => f.GameId)
                .ToListAsync()).ToHashSet();
            foreach (var item in items)
            {
                item.Followed = followedSet.Contains(item.Id);
            }
        }
        await FillFollowCountsAsync(items);
        return new PageResult<GameDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<GameDetailDto?> GetAsync(Guid id, Guid? userId)
    {
        var game = await db.Queryable<GameInfo>()
            .Where(x => x.Id == id && x.Enabled)
            .Select(x => new GameDetailDto
            {
                Id = x.Id,
                Name = x.Name,
                NameEn = x.NameEn,
                Cover = x.Cover,
                Banner = x.Banner,
                Description = x.Description,
                Developer = x.Developer,
                Publisher = x.Publisher,
                ReleaseDate = x.ReleaseDate,
                OfficialUrl = x.OfficialUrl,
                Score = x.Score,
                Followed = false
            }).FirstAsync();
        if (game == null)
        {
            return null;
        }

        if (userId.HasValue)
        {
            game.Followed = await db.Queryable<GameFollow>()
                .Where(f => f.GameId == id && f.UserId == userId.Value)
                .AnyAsync();
        }

        game.Platforms = await db.Queryable<GamePlatform>()
            .Where(x => x.GameId == id)
            .OrderBy(x => x.Platform)
            .Select(x => new GamePlatformDto
            {
                Platform = x.Platform,
                ExternalId = x.ExternalId,
                Url = x.Url
            }).ToListAsync();
        game.Community = await db.Queryable<GameCommunity>()
            .Where(x => x.GameId == id)
            .Select(x => new GameCommunityDto
            {
                ForumBoardId = x.ForumBoardId,
                ChatSessionId = x.ChatSessionId
            }).FirstAsync();
        await FillFollowCountsAsync([game]);
        return game;
    }

    public async Task FollowAsync(Guid gameId, Guid userId)
    {
        if (!await db.Queryable<GameInfo>().AnyAsync(x => x.Id == gameId && x.Enabled))
        {
            throw new UserFriendlyException("游戏不存在或已停用。");
        }
        if (await db.Queryable<GameFollow>().AnyAsync(x => x.GameId == gameId && x.UserId == userId))
        {
            return;
        }

        await db.Insertable(new GameFollow
        {
            GameId = gameId,
            UserId = userId,
            CreatedAt = DateTime.UtcNow
        }).ExecuteCommandAsync();
    }

    public Task UnfollowAsync(Guid gameId, Guid userId) => db.Deleteable<GameFollow>()
        .Where(x => x.GameId == gameId && x.UserId == userId)
        .ExecuteCommandAsync();

    public async Task<List<GameDto>> GetFollowingAsync(Guid userId)
    {
        var items = await db.Queryable<GameFollow>()
            .InnerJoin<GameInfo>((follow, game) => follow.GameId == game.Id)
            .Where((follow, game) => follow.UserId == userId && game.Enabled)
            .OrderBy((follow, game) => follow.CreatedAt, OrderByType.Desc)
            .Select((follow, game) => new GameDto
            {
                Id = game.Id,
                Name = game.Name,
                NameEn = game.NameEn,
                Cover = game.Cover,
                Banner = game.Banner,
                Developer = game.Developer,
                Publisher = game.Publisher,
                ReleaseDate = game.ReleaseDate,
                Score = game.Score,
                Followed = true
            }).ToListAsync();
        await FillFollowCountsAsync(items);
        return items;
    }

    private async Task FillFollowCountsAsync(List<GameDto> games)
    {
        if (games.Count == 0) return;
        var gameIds = games.Select(x => x.Id).Distinct().ToList();
        var counts = await db.Queryable<GameFollow>()
            .Where(x => gameIds.Contains(x.GameId))
            .GroupBy(x => x.GameId)
            .Select(x => new { GameId = x.GameId, Count = SqlFunc.AggregateCount(x.UserId) })
            .ToListAsync();
        var countMap = counts.ToDictionary(x => x.GameId, x => x.Count);
        foreach (var game in games)
        {
            game.FollowCount = countMap.GetValueOrDefault(game.Id);
        }
    }
}
