using System.Diagnostics;
using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.System.OperationLogs;
using Npgsql;
using SqlSugar;
using Volo.Abp;

var connection = Environment.GetEnvironmentVariable("ASTER_AUDIT_TEST_CONNECTION");
if (string.IsNullOrWhiteSpace(connection))
{
    var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
    if (File.Exists(secretsPath))
    {
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
        if (secrets.RootElement.TryGetProperty("Database:ConnectionString", out var value)) connection = value.GetString();
    }
}
if (string.IsNullOrWhiteSpace(connection)) return 2;
var settings = new NpgsqlConnectionStringBuilder(connection);
if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
var schema = "audit_seek_test_" + IdGenerator.New().ToString("N");
var created = false;
await using var admin = new NpgsqlConnection(settings.ConnectionString);
var stage = "connect";
try
{
    await admin.OpenAsync();
    await ExecuteAsync(admin, $"create schema {schema}");
    created = true;
    settings.SearchPath = schema;
    await using var setup = new NpgsqlConnection(settings.ConnectionString);
    await setup.OpenAsync();
    var sqlPath = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../sql"));
    await ExecuteAsync(setup, await File.ReadAllTextAsync(Path.Combine(sqlPath, "018_operation_log.sql")));
    await ExecuteAsync(setup, await File.ReadAllTextAsync(Path.Combine(sqlPath, "119_operation_log_seek.sql")));
    await ExecuteAsync(setup, "create table sys_user(id uuid primary key,account text); create table sys_user_info(user_id uuid primary key,nickname text,name text)");
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", false);
    var queries = new List<string>();
    db.Aop.OnLogExecuting = (sql, parameters) => queries.Add(sql);
    var viewerId = IdGenerator.New();
    var fixtureUserId = IdGenerator.New();
    var orgId = IdGenerator.New();
    var otherOrgId = IdGenerator.New();
    await ExecuteAsync(setup, $"insert into sys_user values('{fixtureUserId}','audit-tester'); insert into sys_user_info values('{fixtureUserId}','Test reviewer',null)");
    var at = DateTime.UtcNow.AddMinutes(-1);
    at = new DateTime(at.Ticks - at.Ticks % 10, DateTimeKind.Utc);
    var fixtures = Enumerable.Range(0, 23).Select(index => new SOperationLog {
        Id = IdGenerator.New(), OrgId = orgId, UserId = index == 0 ? fixtureUserId : null,
        Method = "POST", Path = "/fixture/" + index, StatusCode = 200, Success = true,
        CreatedAt = at, TraceId = "fixture-" + index
    }).ToList();
    await db.Insertable(fixtures).ExecuteCommandAsync();
    await db.Insertable(new SOperationLog { Id = IdGenerator.New(), OrgId = otherOrgId, Method = "POST",
        Path = "/fixture/other", StatusCode = 200, Success = true, CreatedAt = at }).ExecuteCommandAsync();
    var service = new OperationLogService(db);
    var checks = 0;
    void Check(bool condition, string name)
    {
        if (!condition) throw new InvalidOperationException(name);
        checks++;
        Console.WriteLine("PASS " + name);
    }
    async Task<bool> RejectedAsync(Func<Task> action)
    {
        try { await action(); return false; }
        catch (UserFriendlyException) { return true; }
    }
    stage = "cursor correctness";
    queries.Clear();
    var first = await service.GetStreamAsync(viewerId, new() { OrgId = orgId, Limit = 5 });
    Check(first.Items.Count == 5 && first.HasMore && first.NextCursor != null, "bounded page with continuation");
    Check(!queries.Any(sql => sql.Contains("COUNT(", StringComparison.OrdinalIgnoreCase)), "stream performs no exact count");
    var seen = first.Items.Select(x => x.Id).ToList();
    var cursor = first.NextCursor;
    OperationLogCursorResultDto last = first;
    while (cursor != null)
    {
        last = await service.GetStreamAsync(viewerId, new() { OrgId = orgId, Limit = 5, Cursor = cursor });
        seen.AddRange(last.Items.Select(x => x.Id));
        cursor = last.NextCursor;
    }
    var expected = await db.Queryable<SOperationLog>().Where(x => x.OrgId == orgId)
        .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id, OrderByType.Desc).Select(x => x.Id).ToListAsync();
    Check(seen.SequenceEqual(expected) && seen.Distinct().Count() == 23, "same timestamp pages contain every row once in database order");
    Check(!last.HasMore && last.NextCursor == null && last.Items.Count == 3, "terminal page has no continuation");
    var empty = await service.GetStreamAsync(viewerId, new() { OrgId = IdGenerator.New() });
    Check(empty.Items.Count == 0 && !empty.HasMore && empty.NextCursor == null, "empty stream");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { OrgId = otherOrgId, Cursor = first.NextCursor })), "cursor rejects changed organization filter");
    Check(await RejectedAsync(() => service.GetStreamAsync(IdGenerator.New(), new() { OrgId = orgId, Cursor = first.NextCursor })), "cursor rejects another viewer");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { OrgId = orgId, Method = "GET", Cursor = first.NextCursor })), "cursor rejects changed method");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { Cursor = "broken" })), "malformed cursor is a business error");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { Limit = 201 })), "limit is bounded in service");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { StartAt = at.AddHours(1), EndAt = at })), "invalid time interval rejected");
    var filtered = await service.GetStreamAsync(viewerId, new() { OrgId = orgId, UserId = fixtureUserId, Method = " post ", Keyword = " /fixture/0 ", Success = true, StartAt = at, EndAt = at });
    Check(filtered.Items.Single().UserName == "Test reviewer" && filtered.Items.Single().UserAccount == "audit-tester", "filtered stream batch enriches user labels");
    var newId = IdGenerator.New();
    await db.Insertable(new SOperationLog { Id = newId, OrgId = orgId, Method = "POST", Path = "/new-after-page",
        StatusCode = 200, Success = true, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    var next = await service.GetStreamAsync(viewerId, new() { OrgId = orgId, Cursor = first.NextCursor, Limit = 200 });
    Check(!next.Items.Any(x => x.Id == newId), "later inserts do not shift current continuation");
    var anchorId = first.Items[^1].Id;
    await db.Deleteable<SOperationLog>().Where(x => x.Id == anchorId).ExecuteCommandAsync();
    next = await service.GetStreamAsync(viewerId, new() { OrgId = orgId, Cursor = first.NextCursor, Limit = 200 });
    Check(next.Items.Count == 18 && next.Items.All(x => !first.Items.Any(old => old.Id == x.Id)), "deleted anchor does not break continuation");
    var legacy = await service.GetListAsync(new() { OrgId = orgId, PageSize = 5 });
    Check(legacy.TotalCount == 23 && legacy.Items.Count == 5, "legacy page API retains exact total");
    stage = "query plan sample";
    var volumeOrgId = IdGenerator.New();
    await using (var generate = new NpgsqlCommand("insert into sys_operation_log(id,org_id,method,path,status_code,success,duration_ms,created_at) select md5(g::text)::uuid,case when g%10=0 then @org else @otherOrg end,'GET','/volume',200,true,1,timestamptz '2026-01-01 00:00:00+00'+(g/1000)*interval '1 second' from generate_series(1,100000) g", setup))
    {
        generate.Parameters.AddWithValue("org", volumeOrgId);
        generate.Parameters.AddWithValue("otherOrg", otherOrgId);
        await generate.ExecuteNonQueryAsync();
    }
    await ExecuteAsync(setup, "analyze sys_operation_log");
    var timer = Stopwatch.StartNew();
    queries.Clear();
    var volume = await service.GetStreamAsync(viewerId, new() { OrgId = volumeOrgId });
    var volumeNext = await service.GetStreamAsync(viewerId, new() { OrgId = volumeOrgId, Cursor = volume.NextCursor });
    timer.Stop();
    Check(volume.Items.Count == 50 && volumeNext.Items.Count == 50 && volumeNext.HasMore, "100000-row stream sample");
    Check(queries.All(sql => !sql.Contains("COUNT(", StringComparison.OrdinalIgnoreCase)), "volume stream count query absent");
    await using var planCommand = new NpgsqlCommand("explain(analyze,buffers,format json) select id from sys_operation_log where org_id=@org and (created_at,id)<(@at,@id) order by created_at desc,id desc limit 51", setup);
    planCommand.Parameters.AddWithValue("org", volumeOrgId);
    planCommand.Parameters.AddWithValue("at", new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddSeconds(50));
    planCommand.Parameters.AddWithValue("id", Guid.Parse("ffffffff-ffff-ffff-ffff-ffffffffffff"));
    var plan = (string)(await planCommand.ExecuteScalarAsync())!;

    Check(plan.Contains("ix_sys_operation_log_org_seek") && plan.Contains("Index Cond"), "deep seek uses scoped compound index");
    Console.WriteLine($"{checks} checks passed; sample table=100024 rows; two stream calls={timer.Elapsed.TotalMilliseconds:F2}ms (single run, not a load benchmark).");
    Console.WriteLine("DEEP_SEEK_PLAN " + plan);
    return 0;
}
catch (Exception error)
{
    var message = error.Message.Replace(connection, "[redacted]", StringComparison.Ordinal);
    if (!string.IsNullOrEmpty(settings.Password)) message = message.Replace(settings.Password, "[redacted]", StringComparison.Ordinal);
    Console.Error.WriteLine($"FAIL {stage}: {error.GetType().Name}: {message}");
    return 1;
}
finally
{
    if (created)
    {
        await ExecuteAsync(admin, $"drop schema {schema} cascade");
        Console.WriteLine("Isolated test schema removed.");
    }
}
static async Task ExecuteAsync(NpgsqlConnection connection, string sql)
{
    await using var command = new NpgsqlCommand(sql, connection);
    await command.ExecuteNonQueryAsync();
}
