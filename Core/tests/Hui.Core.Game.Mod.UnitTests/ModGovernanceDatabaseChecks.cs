using System.Text.Json;
using Hui.Core.Game;
using Hui.Core.Game.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Storage.Entities;
using Hui.Core.System.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SqlSugar;
using Volo.Abp;

internal static class ModGovernanceDatabaseChecks
{
    public static async Task RunAsync(Action<bool, string> check)
    {
        var connection = Environment.GetEnvironmentVariable("ASTER_GAME_MOD_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(connection))
        {
            var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
            using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
            connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
        }

        var settings = new NpgsqlConnectionStringBuilder(connection);
        if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster")
            throw new InvalidOperationException("Game mod tests require local aster and an isolated schema.");

        var schema = "game_mod_rule_test_" + Guid.NewGuid().ToString("N");
        await using var admin = new NpgsqlConnection(settings.ConnectionString);
        await admin.OpenAsync();
        await ExecuteAsync(admin, $"create schema {schema}");

        try
        {
            settings.SearchPath = schema;
            using var db = new SqlSugarClient(new ConnectionConfig
            {
                ConnectionString = settings.ConnectionString,
                DbType = SqlSugar.DbType.PostgreSQL,
                IsAutoCloseConnection = true,
                InitKeyType = InitKeyType.Attribute
            });

            db.CodeFirst.InitTables(typeof(GameMod), typeof(GameInfo), typeof(GameModVersion),
                typeof(GameModSubscription), typeof(FileStorage), typeof(SUser), typeof(SUserInfo));

            await using var unit = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
            var service = new ModService(db, unit, null!);

            var now = DateTime.UtcNow;
            var ownerId = Guid.NewGuid();
            var otherId = Guid.NewGuid();
            var gameId = Guid.NewGuid();

            var draftModId = Guid.NewGuid();
            var hiddenModId = Guid.NewGuid();
            var publishedModId = Guid.NewGuid();

            var ownedFileId = Guid.NewGuid();
            var foreignFileId = Guid.NewGuid();
            var publicFileId = Guid.NewGuid();

            await db.Insertable(new List<FileStorage>
            {
                new()
                {
                    Id = ownedFileId, OriginalName = "owned.zip", StoredName = "owned.bin",
                    FtpServerCode = "local", FtpPath = "/owned", IsPublic = false, CreatedBy = ownerId, CreatedAt = now
                },
                new()
                {
                    Id = foreignFileId, OriginalName = "foreign.zip", StoredName = "foreign.bin",
                    FtpServerCode = "local", FtpPath = "/foreign", IsPublic = false, CreatedBy = otherId, CreatedAt = now
                },
                new()
                {
                    Id = publicFileId, OriginalName = "public.zip", StoredName = "public.bin",
                    FtpServerCode = "local", FtpPath = "/public", IsPublic = true, CreatedBy = ownerId, CreatedAt = now
                }
            }).ExecuteCommandAsync();

            await db.Insertable(new List<GameMod>
            {
                new()
                {
                    Id = draftModId, GameId = gameId, AuthorId = ownerId, ModIdentifier = "draft.mod",
                    Title = "草稿模组", Category = "data", Status = ModStatuses.Draft, CreatedAt = now
                },
                new()
                {
                    Id = hiddenModId, GameId = gameId, AuthorId = ownerId, ModIdentifier = "hidden.mod",
                    Title = "下架模组", Category = "data", Status = ModStatuses.Hidden, CreatedAt = now
                },
                new()
                {
                    Id = publishedModId, GameId = gameId, AuthorId = ownerId, ModIdentifier = "live.mod",
                    Title = "已发布模组", Category = "data", Status = ModStatuses.Published, CreatedAt = now
                }
            }).ExecuteCommandAsync();

            var anonymousDraftBlocked = false;
            try
            {
                await service.GetAsync(draftModId, null);
            }
            catch (UserFriendlyException ex) when (ex.Message == "该模组尚未发布，暂时无法查看。")
            {
                anonymousDraftBlocked = true;
            }
            check(anonymousDraftBlocked, "draft detail is rejected for anonymous");

            var strangerDraftBlocked = false;
            try
            {
                await service.GetAsync(draftModId, otherId);
            }
            catch (UserFriendlyException ex) when (ex.Message == "该模组尚未发布，暂时无法查看。")
            {
                strangerDraftBlocked = true;
            }
            check(strangerDraftBlocked, "draft detail is rejected for another user");

            var ownerDraftVisible = false;
            try
            {
                ownerDraftVisible = await service.GetAsync(draftModId, ownerId) is not null;
            }
            catch (UserFriendlyException)
            {
                ownerDraftVisible = false;
            }
            check(ownerDraftVisible, "draft detail is visible to the author");

            var hiddenAppendBlocked = false;
            try
            {
                await service.CreateVersionAsync(hiddenModId, ownerId,
                    new CreateModVersionInput { VersionStr = "1.0.0", StorageFileId = ownedFileId });
            }
            catch (UserFriendlyException ex) when (ex.Message == "该模组已被违规下架，创作者不可自行追加版本，请联系平台申诉。")
            {
                hiddenAppendBlocked = true;
            }
            var hiddenVersionCount = await db.Queryable<GameModVersion>()
                .Where(v => v.ModId == hiddenModId).CountAsync();
            check(hiddenAppendBlocked && hiddenVersionCount == 0, "hidden mod rejects appended version");

            var foreignFileBlocked = false;
            try
            {
                await service.CreateVersionAsync(publishedModId, ownerId,
                    new CreateModVersionInput { VersionStr = "1.0.0", StorageFileId = foreignFileId });
            }
            catch (UserFriendlyException ex) when (ex.Message == "只能引用本人上传的素材文件。")
            {
                foreignFileBlocked = true;
            }
            check(foreignFileBlocked, "another user's private file cannot be bound as a version");

            var publicFileBlocked = false;
            try
            {
                await service.CreateVersionAsync(publishedModId, ownerId,
                    new CreateModVersionInput { VersionStr = "1.0.0", StorageFileId = publicFileId });
            }
            catch (UserFriendlyException ex) when (ex.Message == "模组包文件不得为公开文件，请以私有方式重新上传。")
            {
                publicFileBlocked = true;
            }
            check(publicFileBlocked, "public storage file cannot be bound as a version");

            var versionId = await service.CreateVersionAsync(publishedModId, ownerId,
                new CreateModVersionInput { VersionStr = "2.0.0", StorageFileId = ownedFileId });
            var versionRow = await db.Queryable<GameModVersion>().InSingleAsync(versionId);
            var publishedMod = await db.Queryable<GameMod>().InSingleAsync(publishedModId);
            check(versionRow is not null && versionRow.ModId == publishedModId && publishedMod!.CurrentVersionId == versionId,
                "author can publish a version from own private package");
        }
        finally
        {
            await ExecuteAsync(admin, $"drop schema {schema} cascade");
        }
    }

    private static async Task ExecuteAsync(NpgsqlConnection connection, string sql)
    {
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}
