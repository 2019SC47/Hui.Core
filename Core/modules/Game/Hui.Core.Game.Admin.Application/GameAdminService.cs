using Hui.Core.Game.Entities;
using Hui.Core.Game.Steam;
using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.Search;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Game.Admin;

public sealed class GameAdminService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    SteamCatalogSyncService steamCatalogSyncService,
    ISearchIndexWriter searchIndexWriter) : ITransientDependency
{
    public async Task<PageResult<GameAdminDto>> GetListAsync(GameAdminQuery input)
    {
        var keyword = input.Keyword?.Trim();
        var platform = input.Platform?.Trim().ToLowerInvariant();
        var query = db.Queryable<GameInfo>()
            .WhereIF(!string.IsNullOrWhiteSpace(keyword), x =>
                x.Name.Contains(keyword!) || x.NameEn!.Contains(keyword!) || x.Developer!.Contains(keyword!))
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled.Value)
            .WhereIF(!string.IsNullOrWhiteSpace(platform), x => SqlFunc.Subqueryable<GamePlatform>()
                .Where(p => p.GameId == x.Id && p.Platform == platform).Any())
            .OrderBy(x => x.UpdatedAt, OrderByType.Desc)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new GameAdminDto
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
                Enabled = x.Enabled,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            });

        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        await FillRelatedAsync(items);
        return new PageResult<GameAdminDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<GameAdminDetailDto?> GetAsync(Guid id)
    {
        var item = await db.Queryable<GameInfo>()
            .Where(x => x.Id == id)
            .Select(x => new GameAdminDetailDto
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
                Enabled = x.Enabled,
                CreatedAt = x.CreatedAt,
                UpdatedAt = x.UpdatedAt
            }).FirstAsync();
        if (item == null) return null;

        await FillRelatedAsync([item]);
        item.Community = await db.Queryable<GameCommunity>()
            .Where(x => x.GameId == id)
            .Select(x => new GameCommunityAdminDto
            {
                ForumBoardId = x.ForumBoardId,
                ChatSessionId = x.ChatSessionId
            }).FirstAsync();
        return item;
    }

    public async Task<Guid> SaveAsync(SaveGameAdminInput input)
    {
        var name = input.Name.Trim();
        if (string.IsNullOrWhiteSpace(name)) throw new UserFriendlyException("游戏名称不能为空。");
        if (input.Score < 0) throw new UserFriendlyException("游戏评分不能小于 0。");

        var id = input.Id ?? IdGenerator.New();
        var now = DateTime.UtcNow;
        var current = input.Id.HasValue
            ? await db.Queryable<GameInfo>().Where(x => x.Id == id).FirstAsync()
            : null;
        if (input.Id.HasValue && current == null) throw new UserFriendlyException("游戏不存在。");

        List<GamePlatform>? newPlatforms = null;
        if (input.Platforms != null)
        {
            newPlatforms = await BuildPlatformsAsync(id, input.Platforms);
        }

        await unitOfWork.BeginAsync();
        try
        {
            if (current == null)
            {
                await db.Insertable(new GameInfo
                {
                    Id = id,
                    Name = name,
                    NameEn = NormalizeOptional(input.NameEn),
                    Cover = NormalizeOptional(input.Cover),
                    Banner = NormalizeOptional(input.Banner),
                    Description = NormalizeOptional(input.Description),
                    Developer = NormalizeOptional(input.Developer),
                    Publisher = NormalizeOptional(input.Publisher),
                    ReleaseDate = input.ReleaseDate,
                    OfficialUrl = NormalizeOptional(input.OfficialUrl),
                    Score = input.Score,
                    Enabled = input.Enabled,
                    CreatedAt = now
                }).ExecuteCommandAsync();
            }
            else
            {
                await db.Updateable<GameInfo>()
                    .SetColumns(x => new GameInfo
                    {
                        Name = name,
                        NameEn = NormalizeOptional(input.NameEn),
                        Cover = NormalizeOptional(input.Cover),
                        Banner = NormalizeOptional(input.Banner),
                        Description = NormalizeOptional(input.Description),
                        Developer = NormalizeOptional(input.Developer),
                        Publisher = NormalizeOptional(input.Publisher),
                        ReleaseDate = input.ReleaseDate,
                        OfficialUrl = NormalizeOptional(input.OfficialUrl),
                        Score = input.Score,
                        Enabled = input.Enabled,
                        UpdatedAt = now
                    })
                    .Where(x => x.Id == id)
                    .ExecuteCommandAsync();
            }

            if (input.Enabled)
            {
                await searchIndexWriter.UpsertAsync(new SearchIndexDocumentInput
                {
                    ContentType = SearchContentTypes.Game,
                    ContentId = id,
                    Title = name,
                    Summary = NormalizeOptional(input.Description),
                    Keywords = string.Join(' ', new[] { input.NameEn, input.Developer, input.Publisher }.Where(x => !string.IsNullOrWhiteSpace(x))),
                    Cover = NormalizeOptional(input.Cover),
                    AuthorText = NormalizeOptional(input.Developer),
                    PublishedAt = now
                });
            }
            else
            {
                await searchIndexWriter.RemoveAsync(SearchContentTypes.Game, id);
            }

            if (newPlatforms != null)
            {
                await db.Deleteable<GamePlatform>().Where(x => x.GameId == id).ExecuteCommandAsync();
                if (newPlatforms.Count > 0) await db.Insertable(newPlatforms).ExecuteCommandAsync();
            }

            if (!input.ForumBoardId.HasValue && !input.ChatSessionId.HasValue)
            {
                await db.Deleteable<GameCommunity>().Where(x => x.GameId == id).ExecuteCommandAsync();
            }
            else
            {
                await db.Storageable(new GameCommunity
                {
                    GameId = id,
                    ForumBoardId = input.ForumBoardId,
                    ChatSessionId = input.ChatSessionId,
                    UpdatedAt = now
                }).WhereColumns(x => x.GameId).ExecuteCommandAsync();
            }

            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public Task SyncSteamAsync(CancellationToken cancellationToken) =>
        steamCatalogSyncService.SyncAsync(cancellationToken);

    private async Task<List<GamePlatform>> BuildPlatformsAsync(Guid gameId, List<SaveGamePlatformInput> input)
    {
        var normalized = input.Select(x => new
        {
            Platform = x.Platform.Trim().ToLowerInvariant(),
            ExternalId = x.ExternalId.Trim(),
            Url = NormalizeOptional(x.Url)
        }).ToList();
        if (normalized.Any(x => string.IsNullOrWhiteSpace(x.Platform) || string.IsNullOrWhiteSpace(x.ExternalId)))
            throw new UserFriendlyException("游戏平台与外部编号不能为空。");
        if (normalized.GroupBy(x => new { x.Platform, x.ExternalId }).Any(x => x.Count() > 1))
            throw new UserFriendlyException("游戏平台映射存在重复项。");

        var platforms = normalized.Select(x => x.Platform).Distinct().ToList();
        var externalIds = normalized.Select(x => x.ExternalId).Distinct().ToList();
        var conflicts = await db.Queryable<GamePlatform>()
            .Where(x => x.GameId != gameId && platforms.Contains(x.Platform) && externalIds.Contains(x.ExternalId))
            .ToListAsync();
        var conflictSet = conflicts.Select(x => $"{x.Platform}\n{x.ExternalId}").ToHashSet();
        if (normalized.Any(x => conflictSet.Contains($"{x.Platform}\n{x.ExternalId}")))
            throw new UserFriendlyException("游戏平台外部编号已关联其他游戏。");

        var existing = await db.Queryable<GamePlatform>().Where(x => x.GameId == gameId).ToListAsync();
        var existingMap = existing.ToDictionary(x => $"{x.Platform}\n{x.ExternalId}");
        return normalized.Select(x =>
        {
            existingMap.TryGetValue($"{x.Platform}\n{x.ExternalId}", out var old);
            return new GamePlatform
            {
                Id = old?.Id ?? IdGenerator.New(),
                GameId = gameId,
                Platform = x.Platform,
                ExternalId = x.ExternalId,
                Url = x.Url,
                ExternalUpdatedAt = old?.ExternalUpdatedAt,
                PriceChangeNumber = old?.PriceChangeNumber,
                SyncedAt = old?.SyncedAt
            };
        }).ToList();
    }

    private async Task FillRelatedAsync<T>(List<T> items) where T : GameAdminDto
    {
        if (items.Count == 0) return;
        var ids = items.Select(x => x.Id).ToList();
        var platforms = await db.Queryable<GamePlatform>()
            .Where(x => ids.Contains(x.GameId))
            .OrderBy(x => x.Platform)
            .ToListAsync();
        var followCounts = await db.Queryable<GameFollow>()
            .Where(x => ids.Contains(x.GameId))
            .GroupBy(x => x.GameId)
            .Select(x => new { GameId = x.GameId, Count = SqlFunc.AggregateCount(x.UserId) })
            .ToListAsync();
        var platformMap = platforms.GroupBy(x => x.GameId).ToDictionary(x => x.Key, x => x.ToList());
        var countMap = followCounts.ToDictionary(x => x.GameId, x => x.Count);

        foreach (var item in items)
        {
            item.FollowCount = countMap.GetValueOrDefault(item.Id);
            if (!platformMap.TryGetValue(item.Id, out var rows)) continue;
            item.Platforms = rows.Select(x => new GamePlatformAdminDto
            {
                Platform = x.Platform,
                ExternalId = x.ExternalId,
                Url = x.Url,
                ExternalUpdatedAt = x.ExternalUpdatedAt,
                PriceChangeNumber = x.PriceChangeNumber,
                SyncedAt = x.SyncedAt
            }).ToList();
            item.LastSyncedAt = rows.Where(x => x.SyncedAt.HasValue).Select(x => x.SyncedAt).Max();
        }
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
