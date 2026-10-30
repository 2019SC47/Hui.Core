using System.Text.Json;
using Hui.Core.Feedback;
using Hui.Core.Feedback.Admin;
using Hui.Core.Feedback.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Storage.Entities;
using Hui.Core.Storage.Files;
using Hui.Core.System.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SqlSugar;
using Volo.Abp;

internal static class FeedbackBoardDatabaseChecks
{
    public static async Task RunAsync(Action<bool, string> check)
    {
        var connection = Environment.GetEnvironmentVariable("ASTER_FEEDBACK_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(connection))
        {
            var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
            using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
            connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
        }

        var settings = new NpgsqlConnectionStringBuilder(connection);
        if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster")
            throw new InvalidOperationException("Feedback database tests require local aster and an isolated schema.");

        var schema = "feedback_board_test_" + Guid.NewGuid().ToString("N");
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

            db.CodeFirst.InitTables(
                typeof(FeedbackItem),
                typeof(FeedbackEvent),
                typeof(FeedbackAttachment),
                typeof(FeedbackVote),
                typeof(FileStorage),
                typeof(SUser),
                typeof(SUserInfo),
                typeof(SNotification));

            await using var unit = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
            var feedbackService = new FeedbackService(db, unit, null!);
            var adminService = new FeedbackAdminService(db, unit, null!);

            var now = DateTime.UtcNow;
            var userA = Guid.NewGuid();
            var userB = Guid.NewGuid();
            var adminUser = Guid.NewGuid();

            // 1. 种子用户
            await db.Insertable(new List<SUser>
            {
                new() { Id = userA, Account = "user_a", LoginName = "usera", CreatedAt = now },
                new() { Id = userB, Account = "user_b", LoginName = "userb", CreatedAt = now },
                new() { Id = adminUser, Account = "admin", LoginName = "admin", CreatedAt = now }
            }).ExecuteCommandAsync();

            await db.Insertable(new List<SUserInfo>
            {
                new() { UserId = userA, Nickname = "用户A", CreatedAt = now },
                new() { UserId = userB, Nickname = "用户B", CreatedAt = now },
                new() { UserId = adminUser, Nickname = "管理员", CreatedAt = now }
            }).ExecuteCommandAsync();

            // 2. 创建私有 Bug 反馈与私有 Feature 反馈
            var bugId = await feedbackService.CreateAsync(userA, new CreateFeedbackInput
            {
                ProductCode = "web",
                Type = FeedbackTypes.Bug,
                Title = "私有 Bug 反馈标题",
                Description = "用户 A 遇到的私有故障描述",
                AttachmentFileIds = []
            });

            var featureId = await feedbackService.CreateAsync(userA, new CreateFeedbackInput
            {
                ProductCode = "web",
                Type = FeedbackTypes.Feature,
                Title = "待公开的优化建议",
                Description = "用户 A 提出的功能需求说明",
                AttachmentFileIds = []
            });

            // 3. 断言私有隔离：未公开的反馈不能出现在公开建议榜中
            var emptyBoard = await feedbackService.GetBoardAsync(new FeedbackBoardQueryInput { PageIndex = 1, PageSize = 10 }, null);
            check(emptyBoard.TotalCount == 0 && emptyBoard.Items.Count == 0,
                "private bug and unreleased feature do NOT appear on public feedback board");

            var getBugDetailDenied = false;
            try { await feedbackService.GetBoardDetailAsync(bugId, null); }
            catch (UserFriendlyException) { getBugDetailDenied = true; }
            check(getBugDetailDenied, "private bug cannot be read via GetBoardDetailAsync");

            var getUnpublishedFeatureDenied = false;
            try { await feedbackService.GetBoardDetailAsync(featureId, null); }
            catch (UserFriendlyException) { getUnpublishedFeatureDenied = true; }
            check(getUnpublishedFeatureDenied, "unpublished feature cannot be read via GetBoardDetailAsync");

            var userBAccessDetailDenied = false;
            try { await feedbackService.GetDetailAsync(bugId, userB); }
            catch (UserFriendlyException) { userBAccessDetailDenied = true; }
            check(userBAccessDetailDenied, "user B cannot access user A's private feedback detail");

            // 4. 权限与类型守卫：仅本人且仅 feature 可以公开
            var userBPublishDenied = false;
            try { await feedbackService.PublishAsync(featureId, userB); }
            catch (UserFriendlyException) { userBPublishDenied = true; }
            check(userBPublishDenied, "user B cannot publish user A's feature suggestion");

            var publishBugDenied = false;
            try { await feedbackService.PublishAsync(bugId, userA); }
            catch (UserFriendlyException) { publishBugDenied = true; }
            check(publishBugDenied, "cannot publish bug type feedback to public suggestion board");

            // 5. 用户 A 成功公开建议
            await feedbackService.PublishAsync(featureId, userA);
            var boardAfterPublish = await feedbackService.GetBoardAsync(new FeedbackBoardQueryInput { PageIndex = 1, PageSize = 10 }, null);
            check(boardAfterPublish.TotalCount == 1 && boardAfterPublish.Items[0].Id == featureId,
                "feature successfully published and listed on public board");

            var boardDetail = await feedbackService.GetBoardDetailAsync(featureId, userB);
            check(boardDetail.Title == "待公开的优化建议"
                && boardDetail.VoteCount == 0
                && !boardDetail.VotedByMe
                && boardDetail.SubmitterName == "用户A",
                "board detail accurately exposes public fields without private traces");

            // 6. 投票与一人一票幂等验证
            await feedbackService.VoteAsync(featureId, userA);
            var itemAfterVote1 = await db.Queryable<FeedbackItem>().InSingleAsync(featureId);
            check(itemAfterVote1.VoteCount == 1, "first vote increments VoteCount to 1");

            // 用户 A 重复投票：幂等无副作用
            await feedbackService.VoteAsync(featureId, userA);
            var itemAfterRepeatVote = await db.Queryable<FeedbackItem>().InSingleAsync(featureId);
            var voteRecordsUserA = await db.Queryable<FeedbackVote>().CountAsync(x => x.FeedbackId == featureId && x.UserId == userA);
            check(itemAfterRepeatVote.VoteCount == 1 && voteRecordsUserA == 1,
                "duplicate vote by same user is idempotent with exactly 1 vote record");

            // 用户 B 查看时标记 VotedByMe，用户 A 撤票再投
            var userBCheck = await feedbackService.GetBoardDetailAsync(featureId, userA);
            check(userBCheck.VotedByMe, "user A sees VotedByMe = true");

            // 7. 高并发投票测试：10 个独立用户并发给建议投票
            var concurrentVoters = Enumerable.Range(1, 10).Select(_ => Guid.NewGuid()).ToList();
            await db.Insertable(concurrentVoters.Select((uid, i) => new SUser
            {
                Id = uid, Account = $"voter_{i}", LoginName = $"voter_{i}", CreatedAt = now
            }).ToList()).ExecuteCommandAsync();

            var voteTasks = concurrentVoters.Select(voterId => Task.Run(async () =>
            {
                using var client = new SqlSugarClient(new ConnectionConfig
                {
                    ConnectionString = settings.ConnectionString,
                    DbType = SqlSugar.DbType.PostgreSQL,
                    IsAutoCloseConnection = true,
                    InitKeyType = InitKeyType.Attribute
                });
                await using var uow = new UnitOfWork(client, NullLogger<UnitOfWork>.Instance);
                var svc = new FeedbackService(client, uow, null!);
                await svc.VoteAsync(featureId, voterId);
            }));
            await Task.WhenAll(voteTasks);

            var itemAfterConcurrent = await db.Queryable<FeedbackItem>().InSingleAsync(featureId);
            var totalVotes = await db.Queryable<FeedbackVote>().CountAsync(x => x.FeedbackId == featureId);
            check(itemAfterConcurrent.VoteCount == 11 && totalVotes == 11,
                "concurrent votes from 10 distinct users correctly aggregate to 11 votes with 11 records");

            // 8. 终态自动撤公开验证：管理端将建议流转到 closed
            // 先从 pending 流转到 in_progress
            await adminService.ProcessAsync(featureId, adminUser, new ProcessFeedbackInput
            {
                ToStatus = FeedbackStatuses.InProgress,
                ExpectedRevision = 1,
                PublicMessage = "研发团队已排期并开始处理"
            });

            // 再从 in_progress 流转到 closed
            await adminService.ProcessAsync(featureId, adminUser, new ProcessFeedbackInput
            {
                ToStatus = FeedbackStatuses.Closed,
                ExpectedRevision = 2,
                PublicMessage = "该优化需求已上线交付，予以关闭"
            });

            var itemAfterClosed = await db.Queryable<FeedbackItem>().InSingleAsync(featureId);
            check(!itemAfterClosed.IsPublic && itemAfterClosed.Status == FeedbackStatuses.Closed,
                "transitioning to terminal status 'closed' automatically revokes is_public to false");

            var boardAfterClosed = await feedbackService.GetBoardAsync(new FeedbackBoardQueryInput { PageIndex = 1, PageSize = 10 }, null);
            check(boardAfterClosed.TotalCount == 0, "closed suggestion no longer appears on public board");

            var getClosedDetailDenied = false;
            try { await feedbackService.GetBoardDetailAsync(featureId, null); }
            catch (UserFriendlyException) { getClosedDetailDenied = true; }
            check(getClosedDetailDenied, "closed suggestion cannot be retrieved from public board detail");

            var ownFileId = Guid.NewGuid();
            var foreignFileId = Guid.NewGuid();
            var otherUserFileId = Guid.NewGuid();
            await db.Insertable(new List<FileStorage>
            {
                new()
                {
                    Id = ownFileId, OriginalName = "own.txt", StoredName = "own.bin",
                    FtpServerCode = "local", FtpPath = "/own", CreatedBy = userA, CreatedAt = now
                },
                new()
                {
                    Id = foreignFileId, OriginalName = "foreign.txt", StoredName = "foreign.bin",
                    FtpServerCode = "local", FtpPath = "/foreign", CreatedBy = userA, CreatedAt = now
                },
                new()
                {
                    Id = otherUserFileId, OriginalName = "other.txt", StoredName = "other.bin",
                    FtpServerCode = "local", FtpPath = "/other", CreatedBy = userB, CreatedAt = now
                }
            }).ExecuteCommandAsync();

            var attachForeignBlocked = false;
            try
            {
                await feedbackService.CreateAsync(userB, new CreateFeedbackInput
                {
                    ProductCode = "web",
                    Type = FeedbackTypes.Bug,
                    Title = "借用附件",
                    Description = "尝试挂上别人的文件",
                    AttachmentFileIds = [foreignFileId]
                });
            }
            catch (UserFriendlyException)
            {
                attachForeignBlocked = true;
            }
            check(attachForeignBlocked && !await db.Queryable<FeedbackAttachment>().AnyAsync(x => x.FileId == foreignFileId),
                "feedback cannot attach another user's file");

            var ownedFeedbackId = await feedbackService.CreateAsync(userA, new CreateFeedbackInput
            {
                ProductCode = "web",
                Type = FeedbackTypes.Bug,
                Title = "自有附件",
                Description = "挂上自己上传的文件",
                AttachmentFileIds = [ownFileId]
            });
            check(await db.Queryable<FeedbackAttachment>().AnyAsync(x => x.FeedbackId == ownedFeedbackId && x.FileId == ownFileId),
                "feedback accepts the submitter's own file");

            var supplementBlocked = false;
            try
            {
                await feedbackService.AddSupplementAsync(ownedFeedbackId, userA, new SupplementFeedbackInput
                {
                    Message = "再挂一个别人的文件",
                    AttachmentFileIds = [otherUserFileId]
                });
            }
            catch (UserFriendlyException)
            {
                supplementBlocked = true;
            }
            check(supplementBlocked, "supplement cannot attach another user's file");

            await db.Insertable(new FeedbackAttachment
            {
                Id = Guid.NewGuid(),
                FeedbackId = ownedFeedbackId,
                FileId = otherUserFileId,
                SortOrder = 9,
                CreatedAt = now
            }).ExecuteCommandAsync();
            var downloadBlocked = false;
            try
            {
                await feedbackService.GetAttachmentStreamAsync(ownedFeedbackId, otherUserFileId, userA);
            }
            catch (UserFriendlyException)
            {
                downloadBlocked = true;
            }
            check(downloadBlocked, "submitter cannot download a foreign file linked to their feedback");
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
