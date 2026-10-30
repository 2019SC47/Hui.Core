using System.Text.Json;
using Hui.Core.CreativeAsset;
using Hui.Core.CreativeAsset.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Storage.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SqlSugar;
using Volo.Abp;

internal static class AssetDownloadDatabaseChecks
{
    public static async Task RunAsync(Action<bool, string> check)
    {
        var connection = Environment.GetEnvironmentVariable("ASTER_CREATIVE_ASSET_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(connection))
        {
            var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
            using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
            connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
        }

        var settings = new NpgsqlConnectionStringBuilder(connection);
        if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster")
            throw new InvalidOperationException("Creative asset tests require local aster and an isolated schema.");

        var schema = "asset_download_test_" + Guid.NewGuid().ToString("N");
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

            db.CodeFirst.InitTables(typeof(AssetItem), typeof(AssetVersion), typeof(FileStorage));

            await using var unit = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
            var service = new Hui.Core.CreativeAsset.CreativeAssetService(db, unit, null!);

            var now = DateTime.UtcNow;
            var ownerId = Guid.NewGuid();
            var otherUserId = Guid.NewGuid();
            var draftAssetId = Guid.NewGuid();
            var publishedAssetId = Guid.NewGuid();
            var draftFileId = Guid.NewGuid();
            var publishedFileId = Guid.NewGuid();
            var draftVersionId = Guid.NewGuid();
            var publishedVersionId = Guid.NewGuid();

            await db.Insertable(new List<FileStorage>
            {
                new()
                {
                    Id = draftFileId, OriginalName = "draft.png", StoredName = "draft.bin",
                    FtpServerCode = "local", FtpPath = "/draft", CreatedBy = ownerId, CreatedAt = now
                },
                new()
                {
                    Id = publishedFileId, OriginalName = "live.png", StoredName = "live.bin",
                    FtpServerCode = "local", FtpPath = "/live", CreatedBy = ownerId, CreatedAt = now
                }
            }).ExecuteCommandAsync();

            await db.Insertable(new List<AssetItem>
            {
                new()
                {
                    Id = draftAssetId, OwnerUserId = ownerId, Category = "image", Title = "草稿公开素材",
                    Visibility = CreativeAssetVisibilities.Public, LicenseType = CreativeAssetLicenses.Proprietary,
                    Status = CreativeAssetStatuses.Draft, CreatedAt = now
                },
                new()
                {
                    Id = publishedAssetId, OwnerUserId = ownerId, Category = "image", Title = "已发布素材",
                    Visibility = CreativeAssetVisibilities.Public, LicenseType = CreativeAssetLicenses.Proprietary,
                    Status = CreativeAssetStatuses.Published, CreatedAt = now
                }
            }).ExecuteCommandAsync();

            await db.Insertable(new List<AssetVersion>
            {
                new()
                {
                    Id = draftVersionId, AssetId = draftAssetId, VersionNumber = 1, StorageFileId = draftFileId,
                    FileName = "draft.png", FileSize = 12, CreatedAt = now
                },
                new()
                {
                    Id = publishedVersionId, AssetId = publishedAssetId, VersionNumber = 1, StorageFileId = publishedFileId,
                    FileName = "live.png", FileSize = 12, CreatedAt = now
                }
            }).ExecuteCommandAsync();

            var strangerBlocked = false;
            try
            {
                await service.DownloadVersionAsync(draftAssetId, draftVersionId, otherUserId);
            }
            catch (UserFriendlyException ex) when (ex.Message == "素材尚未发布，无法下载。")
            {
                strangerBlocked = true;
            }
            var draftCount = await db.Queryable<AssetItem>().Where(x => x.Id == draftAssetId).Select(x => x.DownloadCount).FirstAsync();
            check(strangerBlocked && draftCount == 0, "public draft cannot be downloaded by another user");

            var anonymousBlocked = false;
            try
            {
                await service.DownloadVersionAsync(draftAssetId, draftVersionId, null);
            }
            catch (UserFriendlyException ex) when (ex.Message == "素材尚未发布，无法下载。")
            {
                anonymousBlocked = true;
            }
            check(anonymousBlocked, "public draft cannot be downloaded anonymously");

            var ownerReachedFile = false;
            try
            {
                await service.DownloadVersionAsync(draftAssetId, draftVersionId, ownerId);
            }
            catch (NullReferenceException)
            {
                ownerReachedFile = true;
            }
            var ownerCount = await db.Queryable<AssetItem>().Where(x => x.Id == draftAssetId).Select(x => x.DownloadCount).FirstAsync();
            check(ownerReachedFile && ownerCount == 1, "owner can pass the draft download gate");

            var publishedReachedFile = false;
            try
            {
                await service.DownloadVersionAsync(publishedAssetId, publishedVersionId, otherUserId);
            }
            catch (NullReferenceException)
            {
                publishedReachedFile = true;
            }
            var publishedCount = await db.Queryable<AssetItem>()
                .Where(x => x.Id == publishedAssetId)
                .Select(x => x.DownloadCount)
                .FirstAsync();
            check(publishedReachedFile && publishedCount == 1, "published public asset still reaches file open");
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
