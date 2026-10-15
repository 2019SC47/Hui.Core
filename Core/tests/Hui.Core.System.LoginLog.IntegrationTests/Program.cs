using System.Diagnostics;
using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.System.Auth;
using Npgsql;
using SqlSugar;
using Volo.Abp;

var connection = Environment.GetEnvironmentVariable("ASTER_LOGIN_LOG_TEST_CONNECTION");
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
var schema = "login_seek_test_" + IdGenerator.New().ToString("N");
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
    await ExecuteAsync(setup, await File.ReadAllTextAsync(Path.Combine(sqlPath, "027_notification_login_log.sql")));
    await ExecuteAsync(setup, await File.ReadAllTextAsync(Path.Combine(sqlPath, "120_login_log_seek.sql")));
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", false);
    var queries = new List<string>();
    db.Aop.OnLogExecuting = (sql, parameters) => queries.Add(sql);
    var viewerId = IdGenerator.New();

    var userId = IdGenerator.New();
    var otherUserId = IdGenerator.New();
    var at = DateTime.UtcNow.AddMinutes(-1);
    at = new DateTime(at.Ticks - at.Ticks % 10, DateTimeKind.Utc);
    var fixtures = Enumerable.Range(0, 23).Select(index => new SLoginLog {
        Id = IdGenerator.New(), UserId = userId,
        Platform = "web", Account = "fixture-" + index, Success = true,
        CreatedAt = at
    }).ToList();
    await db.Insertable(fixtures).ExecuteCommandAsync();
    await db.Insertable(new SLoginLog { Id = IdGenerator.New(), UserId = otherUserId, Platform = "web",
        Account = "other", Success = true, CreatedAt = at }).ExecuteCommandAsync();
    var service = new LoginLogService(db);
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
    var first = await service.GetStreamAsync(viewerId, new() { UserId = userId, Limit = 5 });
    Check(first.Items.Count == 5 && first.HasMore && first.NextCursor != null, "bounded page with continuation");
    Check(!queries.Any(sql => sql.Contains("COUNT(", StringComparison.OrdinalIgnoreCase)), "stream performs no exact count");
    var seen = first.Items.Select(x => x.Id).ToList();
    var cursor = first.NextCursor;
    LoginLogCursorResultDto last = first;
    while (cursor != null)
    {
        last = await service.GetStreamAsync(viewerId, new() { UserId = userId, Limit = 5, Cursor = cursor });
        seen.AddRange(last.Items.Select(x => x.Id));
        cursor = last.NextCursor;
    }
    var expected = await db.Queryable<SLoginLog>().Where(x => x.UserId == userId)
        .OrderBy(x => x.CreatedAt, OrderByType.Desc).OrderBy(x => x.Id, OrderByType.Desc).Select(x => x.Id).ToListAsync();
    Check(seen.SequenceEqual(expected) && seen.Distinct().Count() == 23, "same timestamp pages contain every row once in database order");
    Check(!last.HasMore && last.NextCursor == null && last.Items.Count == 3, "terminal page has no continuation");
    var empty = await service.GetStreamAsync(viewerId, new() { UserId = IdGenerator.New() });
    Check(empty.Items.Count == 0 && !empty.HasMore && empty.NextCursor == null, "empty stream");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { UserId = otherUserId, Cursor = first.NextCursor })), "cursor rejects changed user filter");
    Check(await RejectedAsync(() => service.GetStreamAsync(IdGenerator.New(), new() { UserId = userId, Cursor = first.NextCursor })), "cursor rejects another viewer");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { UserId = userId, Platform = "h5", Cursor = first.NextCursor })), "cursor rejects changed platform");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { Cursor = "broken" })), "malformed cursor is a business error");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { Limit = 201 })), "limit is bounded in service");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { StartAt = at.AddHours(1), EndAt = at })), "invalid time interval rejected");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { Limit = 0 })), "zero limit rejected");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { Account = new string('x', 65) })), "account query length bounded");
    var cursorFields = global::System.Text.Json.Nodes.JsonNode.Parse(Convert.FromBase64String(first.NextCursor!))!;
    cursorFields["Version"] = 2;
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { UserId = userId,
        Cursor = Convert.ToBase64String(JsonSerializer.SerializeToUtf8Bytes(cursorFields)) })), "cursor rejects changed version");
    cursorFields["Version"] = 1;
    cursorFields["BeforeId"] = Guid.Empty;
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { UserId = userId,
        Cursor = Convert.ToBase64String(JsonSerializer.SerializeToUtf8Bytes(cursorFields)) })), "cursor rejects invalid anchor");
    Check(await RejectedAsync(() => service.GetStreamAsync(viewerId, new() { UserId = userId,
        Success = false, Cursor = first.NextCursor })), "cursor rejects changed success filter");
    var filtered = await service.GetStreamAsync(viewerId, new() { UserId = userId, Platform = " web ", Account = " fixture-0 ", Success = true, StartAt = at, EndAt = at });
    Check(filtered.Items.Single().Account == "fixture-0", "combined filters and normalized whitespace");
    var filteredLegacy = await service.GetListAsync(new() { UserId = userId, Platform = " web ", Account = " fixture-0 ", Success = true, StartAt = at, EndAt = at });
    Check(filteredLegacy.Items.Single().Id == filtered.Items.Single().Id, "legacy and stream use identical normalized filters");
    var newId = IdGenerator.New();
    await db.Insertable(new SLoginLog { Id = newId, UserId = userId, Platform = "web", Account = "new-after-page",
        Success = true, CreatedAt = DateTime.UtcNow }).ExecuteCommandAsync();
    var next = await service.GetStreamAsync(viewerId, new() { UserId = userId, Cursor = first.NextCursor, Limit = 200 });
    Check(!next.Items.Any(x => x.Id == newId), "later inserts do not shift current continuation");
    var anchorId = first.Items[^1].Id;
    await db.Deleteable<SLoginLog>().Where(x => x.Id == anchorId).ExecuteCommandAsync();
    next = await service.GetStreamAsync(viewerId, new() { UserId = userId, Cursor = first.NextCursor, Limit = 200 });
    Check(next.Items.Count == 18 && next.Items.All(x => !first.Items.Any(old => old.Id == x.Id)), "deleted anchor does not break continuation");
    var legacy = await service.GetListAsync(new() { UserId = userId, PageSize = 5 });
    Check(legacy.TotalCount == 23 && legacy.Items.Count == 5, "legacy page API retains exact total");
    stage = "query plan sample";
    var volumeUserId = IdGenerator.New();
    await using (var generate = new NpgsqlCommand("insert into sys_login_log(id,user_id,account,platform,success,created_at) select md5(g::text)::uuid,case when g%10=0 then @org else @otherOrg end,'volume','web',true,timestamptz '2026-01-01 00:00:00+00'+(g/1000)*interval '1 second' from generate_series(1,100000) g", setup))
    {
        generate.Parameters.AddWithValue("org", volumeUserId);
        generate.Parameters.AddWithValue("otherOrg", otherUserId);
        await generate.ExecuteNonQueryAsync();
    }
    await ExecuteAsync(setup, "analyze sys_login_log");
    var timer = Stopwatch.StartNew();
    queries.Clear();
    var volume = await service.GetStreamAsync(viewerId, new() { UserId = volumeUserId });
    var volumeNext = await service.GetStreamAsync(viewerId, new() { UserId = volumeUserId, Cursor = volume.NextCursor });
    timer.Stop();
    Check(volume.Items.Count == 50 && volumeNext.Items.Count == 50 && volumeNext.HasMore, "100000-row stream sample");
    Check(queries.All(sql => !sql.Contains("COUNT(", StringComparison.OrdinalIgnoreCase)), "volume stream count query absent");
    Check(queries.All(sql => !System.Text.RegularExpressions.Regex.Replace(sql, @"\bOFFSET\s+0\b", "",
        System.Text.RegularExpressions.RegexOptions.IgnoreCase).Contains("OFFSET", StringComparison.OrdinalIgnoreCase)),
        "volume stream has no nonzero offset");
    await using var planCommand = new NpgsqlCommand("explain(analyze,buffers,format json) select id from sys_login_log where user_id=@org and (created_at,id)<(@at,@id) order by created_at desc,id desc limit 51", setup);
    planCommand.Parameters.AddWithValue("org", volumeUserId);
    planCommand.Parameters.AddWithValue("at", new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddSeconds(50));
    planCommand.Parameters.AddWithValue("id", Guid.Parse("ffffffff-ffff-ffff-ffff-ffffffffffff"));
    var plan = (string)(await planCommand.ExecuteScalarAsync())!;

    Check(plan.Contains("ix_sys_login_log_user_seek") && plan.Contains("Index Cond"), "deep seek uses scoped compound index");
    Console.WriteLine($"{checks} checks passed; sample table=100024 rows; two stream calls={timer.Elapsed.TotalMilliseconds:F2}ms (single run, not a load benchmark).");
    Console.WriteLine("DEEP_SEEK_PLAN " + plan);
    var evidenceDirectory = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../evidence"));
    Directory.CreateDirectory(evidenceDirectory);
    await File.WriteAllTextAsync(Path.Combine(evidenceDirectory, "20261005-login-log-checks.txt"),
        $"{checks} checks passed; sample table=100024 rows; two stream calls={timer.Elapsed.TotalMilliseconds:F2}ms.\nLocal warm single run, not a throughput or latency percentile benchmark.\nPlan index=ix_sys_login_log_user_seek. No public table changes.\n");
    await File.WriteAllTextAsync(Path.Combine(evidenceDirectory, "20261005-deep-seek-plan.json"), plan);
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

