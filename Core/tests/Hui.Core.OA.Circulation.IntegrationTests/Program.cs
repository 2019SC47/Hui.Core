using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.OA;
using Hui.Core.OA.Admin;
using Hui.Core.OA.Entities;
using Hui.Core.System.Entities;
using Hui.Core.System.Notifications;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SqlSugar;
using Volo.Abp;

string? schema = null;
NpgsqlConnection? admin = null;
var stage = "configuration";
var checks = 0;
void Check(bool passed, string label)
{
    if (!passed) throw new InvalidOperationException(label);
    checks++;
    Console.WriteLine("PASS " + label);
}
try
{
    var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
    using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
    var settings = new NpgsqlConnectionStringBuilder(secrets.RootElement.GetProperty("Database:ConnectionString").GetString());
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    admin = new NpgsqlConnection(settings.ConnectionString);
    await admin.OpenAsync();
    var schemaName = "oa_circulation_test_" + IdGenerator.New().ToString("N");
    await ExecuteAsync(admin, $"create schema {schemaName}");
    schema = schemaName;
    settings.SearchPath = schema;
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    // 与Host一致，修正SqlSugar表达式更新产生的Unspecified时间参数。
    db.Aop.OnExecutingChangeSql = (sql, parameters) =>
    {
        foreach (var parameter in parameters)
            if (parameter.Value is DateTime value)
                parameter.Value = value.Kind == DateTimeKind.Local ? value.ToUniversalTime() : DateTime.SpecifyKind(value, DateTimeKind.Utc);
        return new KeyValuePair<string, SugarParameter[]>(sql, parameters);
    };
    stage = "fixture";
    db.CodeFirst.InitTables(typeof(SEmployee), typeof(OaOfficialDocument), typeof(OaOfficialRevision),
        typeof(OaCirculation), typeof(OaCirculationRecipient), typeof(SNotification));
    await using var work = new UnitOfWork(db, NullLogger<UnitOfWork>.Instance);
    var service = new OaOfficialDocumentAdminService(db, work, new NotificationService(db));
    var reader = new OaCirculationService(db, work);
    var orgId = IdGenerator.New();
    var actor = IdGenerator.New();
    var recipient = IdGenerator.New();
    var secondRecipient = IdGenerator.New();
    var stranger = IdGenerator.New();
    await db.Insertable(new[] { actor, recipient, secondRecipient }.Select((userId, index) => new SEmployee
    { Id = IdGenerator.New(), OrgId = orgId, UserId = userId, Name = "接收人" + index, EmployeeNo = "C-" + index,
        State = 1, CreatedAt = DateTime.UtcNow }).ToArray()).ExecuteCommandAsync();
    var revisionId = IdGenerator.New();
    var document = new OaOfficialDocument { Id = IdGenerator.New(), OrgId = orgId, Title = "公文原题",
        Status = "ISSUED", ArchiveStatus = "NONE", IssuedRevisionId = revisionId, CreatedAt = DateTime.UtcNow };
    await db.Insertable(document).ExecuteCommandAsync();
    await db.Insertable(new OaOfficialRevision { Id = revisionId, DocumentId = document.Id,
        VersionNo = 1, Content = "冻结正文", Checksum = "fixture", CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    var input = new CreateOaCirculationInput { RevisionId = revisionId, Title = "  传阅标题  ",
        RecipientUserIds = [recipient, recipient, Guid.Empty, actor, secondRecipient], DueAt = DateTime.UtcNow.AddDays(1) };
    stage = "create and read";
    var statements = new List<string>();
    db.Aop.OnLogExecuting = (sql, _) => statements.Add(sql);
    var id = await service.CreateCirculationAsync(orgId, actor, document.Id, input);
    Check(!work.IsActive, "transaction committed");
    var notifications = await db.Queryable<SNotification>().ToListAsync();
    Check(notifications.Count == 2, "one notification per distinct recipient except actor");
    Check(notifications.All(x => x.BizType == NotificationBizTypes.OaCirculation && x.BizId == id &&
        x.ActorUserId == actor && x.Type == NotificationTypes.System && x.Title == "公文待签收" && x.Content == "传阅标题" && !x.IsRead), "notification contract");
    Check(notifications.Select(x => x.UserId).ToHashSet().SetEquals([recipient, secondRecipient]), "notification recipient scope");
    Check(!notifications.Any(x => x.Content?.Contains("冻结正文") == true), "notification does not copy document body");
    Check(await db.Queryable<OaCirculationRecipient>().CountAsync(x => x.CirculationId == id) == 3, "deduplicated recipients include actor");
    Check(statements.Count(sql => sql.TrimStart().StartsWith("INSERT", StringComparison.OrdinalIgnoreCase) && sql.Contains("sys_notification")) == 1,
        "notifications inserted in one batch");
    Check((await reader.GetAsync(orgId, recipient, id))?.Content == "冻结正文", "recipient deep link reads frozen revision");
    Check((await reader.GetListAsync(orgId, recipient, new())).TotalCount == 1, "recipient inbox");
    Check(await reader.GetAsync(orgId, stranger, id) == null &&
        (await reader.GetListAsync(orgId, stranger, new())).TotalCount == 0, "nonrecipient isolated");
    Check(await reader.GetAsync(IdGenerator.New(), recipient, id) == null, "other org isolated");
    await reader.AcknowledgeAsync(orgId, recipient, id, new() { CommandId = IdGenerator.New(), RevisionId = revisionId });
    Check((await reader.GetAsync(orgId, recipient, id))?.AcknowledgedAt != null, "notification recipient can acknowledge");
    Check(await db.Queryable<SNotification>().CountAsync() == 2, "acknowledge emits no unsupported completion notification");

    stage = "notification failure rollback";
    db.Aop.OnLogExecuting = null;
    var injected = false;
    db.Aop.OnLogExecuted = (sql, _) =>
    {
        if (!sql.TrimStart().StartsWith("INSERT", StringComparison.OrdinalIgnoreCase) || !sql.Contains("sys_notification")) return;
        injected = true;
        throw new InvalidOperationException("fixture notification failure");
    };
    try
    {
        await service.CreateCirculationAsync(orgId, actor, document.Id, input);
        Check(false, "injected failure rejected");
    }
    catch (InvalidOperationException error) when (error.Message == "fixture notification failure") { }
    finally { db.Aop.OnLogExecuted = null; }
    Check(injected && !work.IsActive, "failed notification rolls transaction back");
    Check(await db.Queryable<OaCirculation>().CountAsync() == 1, "circulation rollback");
    Check(await db.Queryable<OaCirculationRecipient>().CountAsync() == 3, "recipient rollback");
    Check(await db.Queryable<SNotification>().CountAsync() == 2, "persisted notification rollback");
    stage = "invalid recipient";
    try
    {
        await service.CreateCirculationAsync(orgId, actor, document.Id, new() { RevisionId = revisionId, RecipientUserIds = [stranger] });
        Check(false, "invalid employee rejected");
    }
    catch (UserFriendlyException) { Check(true, "invalid employee rejected before notification"); }
    Check(await db.Queryable<SNotification>().CountAsync() == 2, "invalid request leaves notifications unchanged");
    var fallbackId = await service.CreateCirculationAsync(orgId, actor, document.Id,
        new() { RevisionId = revisionId, RecipientUserIds = [recipient] });
    Check((await db.Queryable<SNotification>().FirstAsync(x => x.BizId == fallbackId)).Content == "公文原题", "default document title");
    Console.WriteLine($"PASS {checks} circulation checks; isolated schema cleanup follows.");
    stage = "user meeting names and schedule types";
    await UserMeetingChecks.RunAsync(db);
    return 0;
}
catch (Exception error)
{
    Console.Error.WriteLine($"FAIL {stage}: {error.GetType().Name}");
    if (error is InvalidOperationException || error is SqlSugarException || error is ArgumentException) Console.Error.WriteLine(error.Message);
    Console.Error.WriteLine(string.Join('\n', (error.StackTrace ?? "").Split('\n').Where(x => x.Contains("UserMeetingChecks") || x.Contains("OaService"))));
    return 1;
}
finally
{
    if (admin != null)
    {
        if (schema != null) await ExecuteAsync(admin, $"drop schema if exists {schema} cascade");
        await admin.DisposeAsync();
    }
}
static async Task ExecuteAsync(NpgsqlConnection connection, string sql)
{
    await using var command = new NpgsqlCommand(sql, connection);
    await command.ExecuteNonQueryAsync();
}
