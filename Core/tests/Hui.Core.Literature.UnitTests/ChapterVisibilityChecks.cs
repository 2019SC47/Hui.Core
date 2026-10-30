using System.Text.Json;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Literature;
using Hui.Core.Literature.Admin;
using Hui.Core.Literature.Entities;
using Hui.Core.Search;
using Hui.Core.Search.Entities;
using Hui.Core.System.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SqlSugar;
using Volo.Abp;

internal static class ChapterVisibilityChecks
{
    public static async Task RunAsync(Action<bool, string> check)
    {
        var connection = Environment.GetEnvironmentVariable("ASTER_LITERATURE_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(connection))
        {
            var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
            using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
            connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
        }

        var settings = new NpgsqlConnectionStringBuilder(connection);
        if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster")
            throw new InvalidOperationException("Literature tests require local aster and an isolated schema.");

        var schema = "literature_visibility_test_" + Guid.NewGuid().ToString("N");
        await using var admin = new NpgsqlConnection(settings.ConnectionString);
        await admin.OpenAsync();
        // 原生 DDL 只管理本测试随机 schema；业务读写仍使用 SqlSugar。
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
            db.CodeFirst.InitTables(
                typeof(LiteratureWork),
                typeof(LiteratureVolume),
                typeof(LiteratureChapter),
                typeof(LiteratureBookshelf),
                typeof(LiteratureReadingProgress),
                typeof(LiteratureWorkAudit),
                typeof(SNotification),
                typeof(SearchDocument));
            await using var unit = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
            var service = new LiteratureService(db, unit, new UnusedSearchWriter());
            var now = DateTime.UtcNow;
            var authorId = Guid.NewGuid();
            var readerId = Guid.NewGuid();
            var workId = Guid.NewGuid();
            var volumeId = Guid.NewGuid();
            var chapterId = Guid.NewGuid();
            await db.Insertable(new LiteratureWork
            {
                Id = workId, AuthorId = authorId, Title = "Fixture work",
                Status = LiteratureStatuses.Published, Revision = 1, CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(new LiteratureVolume
            {
                Id = volumeId, WorkId = workId, Title = "Fixture volume", CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(new LiteratureChapter
            {
                Id = chapterId, WorkId = workId, VolumeId = volumeId, Title = "Fixture chapter",
                DraftContent = "private draft", PublishedContent = "public snapshot",
                Status = LiteratureStatuses.Published, Revision = 1, CreatedAt = now
            }).ExecuteCommandAsync();

            short[] statuses = [LiteratureStatuses.Published, LiteratureStatuses.Draft, LiteratureStatuses.Hidden];
            foreach (var workStatus in statuses)
            {
                await db.Updateable<LiteratureWork>().SetColumns(x => x.Status == workStatus)
                    .Where(x => x.Id == workId).ExecuteCommandAsync();
                foreach (var chapterStatus in statuses)
                {
                    await db.Updateable<LiteratureChapter>().SetColumns(x => x.Status == chapterStatus)
                        .Where(x => x.Id == chapterId).ExecuteCommandAsync();
                    foreach (var identity in new (string Name, Guid? Id)[]
                        { ("anonymous", null), ("reader", readerId), ("author", authorId) })
                    {
                        var allowed = identity.Id == authorId ||
                            (workStatus == LiteratureStatuses.Published && chapterStatus == LiteratureStatuses.Published);
                        ChapterDetailDto? detail = null;
                        try { detail = await service.GetChapterDetailAsync(chapterId, identity.Id); }
                        catch (UserFriendlyException) { }
                        check((detail != null) == allowed,
                            $"chapter direct link: work={workStatus}, chapter={chapterStatus}, {identity.Name}");
                        if (detail != null)
                            check(detail.Content == (identity.Id == authorId && chapterStatus == LiteratureStatuses.Draft
                                ? "private draft" : "public snapshot"), $"snapshot content: {identity.Name}, {workStatus}/{chapterStatus}");
                    }
                }
            }

            var viewsBefore = await db.Queryable<LiteratureWork>().Where(x => x.Id == workId).Select(x => x.ViewCount).FirstAsync();
            foreach (var chapterStatus in statuses)
            {
                await db.Updateable<LiteratureChapter>().SetColumns(x => x.Status == chapterStatus)
                    .Where(x => x.Id == chapterId).ExecuteCommandAsync();
                var draft = await service.GetChapterDraftAsync(chapterId, authorId);
                check(draft.Title == "Fixture chapter" && draft.SortOrder == 0
                    && draft.DraftContent == "private draft" && draft.Revision == 1,
                    $"author draft read ignores publish status {chapterStatus}");
                var denied = false;
                try { await service.GetChapterDraftAsync(chapterId, readerId); }
                catch (UserFriendlyException) { denied = true; }
                check(denied, $"reader cannot read author draft at status {chapterStatus}");
            }
            var viewsAfter = await db.Queryable<LiteratureWork>().Where(x => x.Id == workId).Select(x => x.ViewCount).FirstAsync();
            check(viewsBefore == viewsAfter, "author draft read does not increment view count");

            await db.Updateable<LiteratureWork>().SetColumns(x => x.Status == LiteratureStatuses.Published)
                .Where(x => x.Id == workId).ExecuteCommandAsync();

            var draftChapterId = Guid.NewGuid();
            await db.Insertable(new LiteratureBookshelf
            {
                Id = Guid.NewGuid(),
                UserId = readerId,
                WorkId = workId,
                CreatedAt = now
            }).ExecuteCommandAsync();

            await db.Insertable(new LiteratureChapter
            {
                Id = draftChapterId, WorkId = workId, VolumeId = volumeId, Title = "Pending chapter",
                DraftContent = "pending body", Status = LiteratureStatuses.Draft, Revision = 1, CreatedAt = now
            }).ExecuteCommandAsync();
            var workStatusBeforePublish = await db.Queryable<LiteratureWork>().Where(x => x.Id == workId).Select(x => x.Status).FirstAsync();
            var searchFailed = false;
            try
            {
                await service.PublishChapterAsync(draftChapterId, authorId, new PublishChapterInput { ExpectedRevision = 1 });
            }
            catch (InvalidOperationException)
            {
                searchFailed = true;
            }
            var draftAfter = await db.Queryable<LiteratureChapter>().InSingleAsync(draftChapterId);
            var workStatusAfterPublish = await db.Queryable<LiteratureWork>().Where(x => x.Id == workId).Select(x => x.Status).FirstAsync();
            var notificationsAfterRollback = await db.Queryable<SNotification>().Where(x => x.UserId == readerId).CountAsync();
            check(searchFailed
                && draftAfter.Status == LiteratureStatuses.Draft
                && draftAfter.Revision == 1
                && draftAfter.PublishedContent == string.Empty
                && workStatusAfterPublish == workStatusBeforePublish
                && notificationsAfterRollback == 0,
                "search failure rolls back chapter publish and bookshelf reader notifications");

            var publishing = new LiteratureService(db, unit, new SearchIndexWriter(db));
            await publishing.PublishChapterAsync(draftChapterId, authorId, new PublishChapterInput { ExpectedRevision = 1 });
            var published = await db.Queryable<LiteratureChapter>().InSingleAsync(draftChapterId);
            var indexed = await db.Queryable<SearchDocument>().FirstAsync(x => x.ContentId == workId);
            var notificationsAfterSuccess = await db.Queryable<SNotification>().Where(x => x.UserId == readerId).CountAsync();
            check(published.Status == LiteratureStatuses.Published
                && published.PublishedContent == "pending body"
                && published.Revision == 2
                && indexed != null
                && indexed.ContentType == SearchContentTypes.Literature
                && indexed.Title == "Fixture work"
                && notificationsAfterSuccess == 1,
                "chapter publish writes a literature search document and notifies bookshelf reader");

            // 下架作品禁止作者发布章节
            await db.Updateable<LiteratureWork>().SetColumns(x => x.Status == LiteratureStatuses.Hidden)
                .Where(x => x.Id == workId).ExecuteCommandAsync();
            var hiddenWorkChapterId = Guid.NewGuid();
            await db.Insertable(new LiteratureChapter
            {
                Id = hiddenWorkChapterId, WorkId = workId, VolumeId = volumeId, Title = "Hidden work chapter",
                DraftContent = "hidden body", Status = LiteratureStatuses.Draft, Revision = 1, CreatedAt = now
            }).ExecuteCommandAsync();
            var hiddenPublishBlocked = false;
            try
            {
                await publishing.PublishChapterAsync(hiddenWorkChapterId, authorId, new PublishChapterInput { ExpectedRevision = 1 });
            }
            catch (UserFriendlyException)
            {
                hiddenPublishBlocked = true;
            }
            var workStatusStillHidden = await db.Queryable<LiteratureWork>().Where(x => x.Id == workId).Select(x => x.Status).FirstAsync();
            check(hiddenPublishBlocked && workStatusStillHidden == LiteratureStatuses.Hidden, "author cannot publish chapter when work is hidden by governance");

            await db.Updateable<LiteratureWork>().SetColumns(x => x.Status == LiteratureStatuses.Published)
                .Where(x => x.Id == workId).ExecuteCommandAsync();
            var hiddenChapterId = Guid.NewGuid();
            await db.Insertable(new LiteratureChapter
            {
                Id = hiddenChapterId, WorkId = workId, VolumeId = volumeId, Title = "Hidden chapter",
                DraftContent = "replacement draft", PublishedContent = "old public",
                Status = LiteratureStatuses.Hidden, Revision = 3, CreatedAt = now
            }).ExecuteCommandAsync();
            var chapterRepublishBlocked = false;
            try
            {
                await publishing.PublishChapterAsync(hiddenChapterId, authorId, new PublishChapterInput { ExpectedRevision = 3 });
            }
            catch (UserFriendlyException)
            {
                chapterRepublishBlocked = true;
            }
            var hiddenChapter = await db.Queryable<LiteratureChapter>().InSingleAsync(hiddenChapterId);
            check(chapterRepublishBlocked
                && hiddenChapter.Status == LiteratureStatuses.Hidden
                && hiddenChapter.Revision == 3
                && hiddenChapter.PublishedContent == "old public",
                "author cannot republish a chapter hidden by governance");

            var governance = new LiteratureAdminService(db, unit, new SearchIndexWriter(db));
            await governance.ChangeChapterStatusAsync(hiddenChapterId, Guid.NewGuid(), new ChangeChapterStatusInput
            {
                Status = LiteratureStatuses.Published,
                Reason = "治理恢复"
            });
            var restoredChapter = await db.Queryable<LiteratureChapter>().InSingleAsync(hiddenChapterId);
            check(restoredChapter.Status == LiteratureStatuses.Published
                && restoredChapter.Revision == 3
                && restoredChapter.PublishedContent == "old public",
                "admin restore returns a hidden chapter without the author publish endpoint");

            // 阅读进度跨作品归属校验
            var otherWorkId = Guid.NewGuid();
            var otherVolumeId = Guid.NewGuid();
            var otherChapterId = Guid.NewGuid();
            await db.Insertable(new LiteratureWork
            {
                Id = otherWorkId, AuthorId = authorId, Title = "Other work",
                Status = LiteratureStatuses.Published, Revision = 1, CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(new LiteratureVolume
            {
                Id = otherVolumeId, WorkId = otherWorkId, Title = "Other volume", CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(new LiteratureChapter
            {
                Id = otherChapterId, WorkId = otherWorkId, VolumeId = otherVolumeId, Title = "Other chapter",
                DraftContent = "other draft", PublishedContent = "other public",
                Status = LiteratureStatuses.Published, Revision = 1, CreatedAt = now
            }).ExecuteCommandAsync();

            var crossWorkBlocked = false;
            try
            {
                await service.SaveProgressAsync(readerId, new SaveProgressInput
                {
                    WorkId = workId,
                    ChapterId = otherChapterId,
                    Position = 50
                });
            }
            catch (UserFriendlyException)
            {
                crossWorkBlocked = true;
            }
            check(crossWorkBlocked, "reading progress rejects chapter from a different work");

            await service.SaveProgressAsync(readerId, new SaveProgressInput
            {
                WorkId = otherWorkId,
                ChapterId = otherChapterId,
                Position = 88
            });
            var savedProgress = await service.GetProgressAsync(otherWorkId, readerId);
            check(savedProgress != null && savedProgress.ChapterId == otherChapterId && savedProgress.Position == 88,
                "reading progress correctly saved and retrieved for matching work and chapter");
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

    private sealed class UnusedSearchWriter : ISearchIndexWriter
    {
        public Task UpsertAsync(SearchIndexDocumentInput input) => throw new InvalidOperationException();
        public Task UpsertManyAsync(IReadOnlyCollection<SearchIndexDocumentInput> inputs) => throw new InvalidOperationException();
        public Task RemoveAsync(string contentType, Guid contentId) => throw new InvalidOperationException();
        public Task RemoveManyAsync(string contentType, IReadOnlyCollection<Guid> contentIds) => throw new InvalidOperationException();
    }
}
