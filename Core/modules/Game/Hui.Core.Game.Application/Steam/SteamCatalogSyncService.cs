using Hui.Core.Game.Entities;
using Hui.Core.Identifiers;
using Hui.Core.Search;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.Game.Steam;

public sealed class SteamCatalogSyncService(
    ISqlSugarClient db,
    IUnitOfWork unitOfWork,
    SteamCatalogClient client,
    ISearchIndexWriter searchIndexWriter) : ITransientDependency
{
    public async Task SyncAsync(CancellationToken cancellationToken)
    {
        var latestExternalUpdate = await db.Queryable<GamePlatform>()
            .Where(x => x.Platform == GamePlatforms.Steam && x.ExternalUpdatedAt.HasValue)
            .MaxAsync(x => x.ExternalUpdatedAt);
        var ifModifiedSince = latestExternalUpdate.HasValue
            ? (uint)Math.Max(0, new DateTimeOffset(latestExternalUpdate.Value).ToUnixTimeSeconds() - 1)
            : 0;

        uint lastAppId = 0;
        while (true)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var page = await client.GetAppsAsync(lastAppId, ifModifiedSince, cancellationToken);
            if (page.Apps.Count == 0)
            {
                break;
            }

            await SavePageAsync(page.Apps);
            if (!page.HaveMoreResults)
            {
                break;
            }

            var nextLastAppId = page.LastAppId > 0 ? page.LastAppId : page.Apps.Max(x => x.AppId);
            if (nextLastAppId <= lastAppId)
            {
                break;
            }
            lastAppId = nextLastAppId;
        }
    }

    private async Task SavePageAsync(List<SteamAppItem> apps)
    {
        var now = DateTime.UtcNow;
        var externalIds = apps.Select(x => x.AppId.ToString()).Distinct().ToList();
        var platforms = await db.Queryable<GamePlatform>()
            .Where(x => x.Platform == GamePlatforms.Steam && externalIds.Contains(x.ExternalId))
            .ToListAsync();
        var platformMap = platforms.ToDictionary(x => x.ExternalId);

        var existingGameIds = platforms.Select(x => x.GameId).Distinct().ToList();
        List<GameInfo> games = existingGameIds.Count == 0
            ? []
            : await db.Queryable<GameInfo>().Where(x => existingGameIds.Contains(x.Id)).ToListAsync();
        var gameMap = games.ToDictionary(x => x.Id);

        var newGames = new List<GameInfo>();
        var newPlatforms = new List<GamePlatform>();
        var updateGames = new List<GameInfo>();
        var updatePlatforms = new List<GamePlatform>();

        foreach (var app in apps)
        {
            var externalId = app.AppId.ToString();
            var externalUpdatedAt = DateTimeOffset.FromUnixTimeSeconds(app.LastModified).UtcDateTime;
            if (!platformMap.TryGetValue(externalId, out var platform))
            {
                var gameId = IdGenerator.New();
                newGames.Add(new GameInfo
                {
                    Id = gameId,
                    Name = app.Name,
                    NameEn = app.Name,
                    Enabled = true,
                    CreatedAt = now
                });
                newPlatforms.Add(new GamePlatform
                {
                    Id = IdGenerator.New(),
                    GameId = gameId,
                    Platform = GamePlatforms.Steam,
                    ExternalId = externalId,
                    Url = $"https://store.steampowered.com/app/{app.AppId}",
                    ExternalUpdatedAt = externalUpdatedAt,
                    PriceChangeNumber = app.PriceChangeNumber,
                    SyncedAt = now
                });
                continue;
            }

            platform.ExternalUpdatedAt = externalUpdatedAt;
            platform.PriceChangeNumber = app.PriceChangeNumber;
            platform.SyncedAt = now;
            updatePlatforms.Add(platform);

            if (gameMap.TryGetValue(platform.GameId, out var game) && game.Name != app.Name)
            {
                game.Name = app.Name;
                game.NameEn = app.Name;
                game.UpdatedAt = now;
                updateGames.Add(game);
            }
        }

        await unitOfWork.BeginAsync();
        try
        {
            if (newGames.Count > 0)
            {
                await db.Insertable(newGames).ExecuteCommandAsync();
                await db.Insertable(newPlatforms).ExecuteCommandAsync();
            }
            if (updateGames.Count > 0)
            {
                await db.Updateable(updateGames).ExecuteCommandAsync();
            }
            if (updatePlatforms.Count > 0)
            {
                await db.Updateable(updatePlatforms).ExecuteCommandAsync();
            }
            await searchIndexWriter.UpsertManyAsync(newGames.Concat(updateGames)
                .Where(x => x.Enabled)
                .Select(x => new SearchIndexDocumentInput
                {
                    ContentType = SearchContentTypes.Game,
                    ContentId = x.Id,
                    Title = x.Name,
                    Summary = x.Description,
                    Keywords = string.Join(' ', new[] { x.NameEn, x.Developer, x.Publisher }.Where(value => !string.IsNullOrWhiteSpace(value))),
                    Cover = x.Cover,
                    AuthorText = x.Developer,
                    PublishedAt = x.UpdatedAt ?? x.CreatedAt
                }).ToList());
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}
