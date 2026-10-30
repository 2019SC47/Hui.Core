using System.Text.Json;
using Hui.Core.Circle;
using Hui.Core.Circle.Entities;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Topic;
using Hui.Core.Topic.Entities;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SqlSugar;
using Volo.Abp;

internal static class CircleTopicRecountDatabaseChecks
{
    public static async Task RunAsync(Action<bool, string> check)
    {
        var connection = Environment.GetEnvironmentVariable("ASTER_CIRCLE_TOPIC_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(connection))
        {
            var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
            using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
            connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
        }

        var settings = new NpgsqlConnectionStringBuilder(connection);
        if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster")
            throw new InvalidOperationException("Circle/Topic recount tests require local aster and an isolated schema.");

        var schema = "circle_topic_recount_test_" + Guid.NewGuid().ToString("N");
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

            db.CodeFirst.InitTables(typeof(CircleInfo), typeof(CircleMember),
                typeof(TopicInfo), typeof(TopicFollow), typeof(TopicBinding));

            await using (var migrationConnection = new NpgsqlConnection(settings.ConnectionString))
            {
                await migrationConnection.OpenAsync();
                await ExecuteAsync(migrationConnection, await File.ReadAllTextAsync(ResolveSqlPath("134_circle_governance_audit.sql")));
                await ExecuteAsync(migrationConnection, await File.ReadAllTextAsync(ResolveSqlPath("135_topic_governance_audit.sql")));
            }

            await using var unit = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
            var circleMaintenance = new CircleMaintenanceService(db, unit);
            var topicMaintenance = new TopicMaintenanceService(db, unit);
            var circleAdmin = new CircleAdminService(circleMaintenance);
            var topicAdmin = new TopicAdminService(topicMaintenance);

            var now = DateTime.UtcNow;
            var operatorId = Guid.NewGuid();

            var circleId = Guid.NewGuid();
            await db.Insertable(new CircleInfo
            {
                Id = circleId, OwnerUserId = operatorId, Code = "drifted", Name = "漂移社区",
                Visibility = CircleVisibilities.Public, JoinPolicy = CircleJoinPolicies.Open,
                Status = CircleStatuses.Active, MemberCount = 9, Revision = 0, CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(new List<CircleMember>
            {
                new() { CircleId = circleId, UserId = Guid.NewGuid(), RoleCode = CircleMemberRoles.Member, Status = CircleMemberStatuses.Active, JoinedAt = now },
                new() { CircleId = circleId, UserId = Guid.NewGuid(), RoleCode = CircleMemberRoles.Member, Status = CircleMemberStatuses.Active, JoinedAt = now },
                new() { CircleId = circleId, UserId = Guid.NewGuid(), RoleCode = CircleMemberRoles.Member, Status = CircleMemberStatuses.Left, JoinedAt = now }
            }).ExecuteCommandAsync();

            await circleMaintenance.RecountAsync(circleId, operatorId, "成员计数漂移治理");
            var circleAfter = await db.Queryable<CircleInfo>().Where(x => x.Id == circleId).FirstAsync();
            check(circleAfter!.MemberCount == 2, "circle member_count is restored from active members");
            check(circleAfter.Revision == 0, "circle revision is not disturbed by recount");

            var circleAudit = await db.Queryable<CircleGovernanceAudit>().Where(x => x.CircleId == circleId).FirstAsync();
            check(circleAudit is not null && circleAudit.Action == CircleGovernanceActions.Recount &&
                  circleAudit.BeforeMemberCount == 9 && circleAudit.AfterMemberCount == 2 && circleAudit.OperatorUserId == operatorId,
                "circle recount writes governance audit with before/after counts");

            var topicId = Guid.NewGuid();
            await db.Insertable(new TopicInfo
            {
                Id = topicId, CreatorUserId = operatorId, Code = "drifted", Name = "漂移话题",
                Status = TopicStatuses.Active, FollowerCount = 7, ContentCount = 5, Revision = 0, CreatedAt = now
            }).ExecuteCommandAsync();
            await db.Insertable(new List<TopicFollow>
            {
                new() { TopicId = topicId, UserId = Guid.NewGuid(), FollowedAt = now },
                new() { TopicId = topicId, UserId = Guid.NewGuid(), FollowedAt = now },
                new() { TopicId = topicId, UserId = Guid.NewGuid(), FollowedAt = now }
            }).ExecuteCommandAsync();
            await db.Insertable(new List<TopicBinding>
            {
                new() { TopicId = topicId, TargetType = TopicBindingTargetTypes.BlogPost, TargetId = Guid.NewGuid(), CreatedBy = operatorId, CreatedAt = now },
                new() { TopicId = topicId, TargetType = TopicBindingTargetTypes.Video, TargetId = Guid.NewGuid(), CreatedBy = operatorId, CreatedAt = now }
            }).ExecuteCommandAsync();

            await topicAdmin.RecountAsync(topicId, new TopicRecountInput { Reason = "热点计数漂移治理" }, operatorId);
            var topicAfter = await db.Queryable<TopicInfo>().Where(x => x.Id == topicId).FirstAsync();
            check(topicAfter!.FollowerCount == 3 && topicAfter.ContentCount == 2, "topic follower/content counts are restored from fact tables");
            check(topicAfter.Revision == 0, "topic revision is not disturbed by recount");

            var topicAudit = await db.Queryable<TopicGovernanceAudit>().Where(x => x.TopicId == topicId).FirstAsync();
            check(topicAudit is not null && topicAudit.Action == TopicGovernanceActions.Recount &&
                  topicAudit.BeforeFollowerCount == 7 && topicAudit.AfterFollowerCount == 3 &&
                  topicAudit.BeforeContentCount == 5 && topicAudit.AfterContentCount == 2,
                "topic recount writes governance audit with before/after counts");

            var emptyReasonRejected = false;
            try
            {
                await circleAdmin.RecountAsync(circleId, new CircleRecountInput { Reason = "   " }, operatorId);
            }
            catch (UserFriendlyException ex) when (ex.Message == "治理原因不能为空。")
            {
                emptyReasonRejected = true;
            }
            check(emptyReasonRejected, "blank governance reason is rejected");

            var missingCircleRejected = false;
            try
            {
                await circleMaintenance.RecountAsync(Guid.NewGuid(), operatorId, "不存在对象");
            }
            catch (UserFriendlyException ex) when (ex.Message == "Circle 不存在。")
            {
                missingCircleRejected = true;
            }
            check(missingCircleRejected, "recount rejects an unknown circle");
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

    private static string ResolveSqlPath(string fileName)
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory != null && !File.Exists(Path.Combine(directory.FullName, "sql", fileName)))
            directory = directory.Parent;
        if (directory == null) throw new InvalidOperationException($"无法定位迁移脚本 {fileName}。");
        return Path.Combine(directory.FullName, "sql", fileName);
    }
}
