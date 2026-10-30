using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.OA.Admin;
using Hui.Core.OA.Entities;
using Hui.Core.System.Entities;
using Npgsql;
using SqlSugar;
using Volo.Abp;

string? schema = null;
NpgsqlConnection? admin = null;
var stage = "loan visibility contract";
try
{
    LoanVisibilityChecks.CheckContracts();
    stage = "configuration";
    var connection = Environment.GetEnvironmentVariable("ASTER_OA_MEETING_TEST_CONNECTION");
    if (string.IsNullOrWhiteSpace(connection))
    {
        var path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(path));
        connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
    }
    var settings = new NpgsqlConnectionStringBuilder(connection);
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    var schemaName = "oa_meeting_test_" + IdGenerator.New().ToString("N");
    admin = new NpgsqlConnection(settings.ConnectionString);
    await admin.OpenAsync();
    await ExecuteAsync(admin, $"create schema {schemaName}");
    schema = schemaName;
    settings.SearchPath = schema;
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    db.CodeFirst.InitTables(typeof(SUser), typeof(SUserInfo), typeof(OaMeeting), typeof(OaMeetingRoom),
        typeof(OaMeetingMember), typeof(OaMeetingAction));
    stage = "asset and certificate loan visibility";
    await LoanVisibilityChecks.RunAsync(db);
    stage = "execution operators and seal commands";
    await ExecutionNameChecks.RunAsync(db);
    stage = "meeting display names";
    var at = new DateTime(2026, 10, 5, 4, 0, 0, DateTimeKind.Utc);
    var users = Enumerable.Range(0, 4).Select(index => new SUser { Id = IdGenerator.New(),
        Account = "fixture-account-" + index, LoginName = "fixture-login-" + index,
        State = (short)(index == 0 ? 0 : 1), PasswordHash = "FIXTURE_NOT_A_PASSWORD", CreatedAt = at }).ToArray();
    await db.Insertable(users).ExecuteCommandAsync();
    await db.Insertable(new[] { new SUserInfo { UserId = users[0].Id, Name = "停用组织者", CreatedAt = at },
        new SUserInfo { UserId = users[1].Id, Name = "  ", CreatedAt = at },
        new SUserInfo { UserId = users[2].Id, Name = "成员姓名", CreatedAt = at } }).ExecuteCommandAsync();
    var room = new OaMeetingRoom { Id = IdGenerator.New(), Name = "停用历史会议室", Enabled = false, CreatedAt = at };
    await db.Insertable(room).ExecuteCommandAsync();
    var missingUser = IdGenerator.New();
    var meetings = Enumerable.Range(0, 18).Select(index => new OaMeeting { Id = IdGenerator.New(), Title = "fixture-meeting-" + index,
        OrganizerUserId = index == 1 ? missingUser : index == 2 ? users[1].Id : users[0].Id,
        RoomId = index == 1 ? IdGenerator.New() : index == 2 ? null : room.Id,
        StartAt = at.AddMinutes(index), EndAt = at.AddMinutes(index + 30), CreatedAt = at, Status = 0 }).ToArray();
    await db.Insertable(meetings).ExecuteCommandAsync();
    await db.Insertable(new[] { users[2].Id, users[3].Id, missingUser }.Select(id => new OaMeetingMember {
        Id = IdGenerator.New(), MeetingId = meetings[0].Id, UserId = id, MemberType = "member" }).ToArray()).ExecuteCommandAsync();
    await db.Insertable(new[] { users[1].Id, missingUser, users[0].Id }.Select(id => new OaMeetingAction {
        Id = IdGenerator.New(), MeetingId = meetings[0].Id, CommandId = IdGenerator.New(), OperatorUserId = id,
        Reason = "fixture", OccurredAt = at }).ToArray()).ExecuteCommandAsync();
    var service = new OaMeetingAdminService(db, null!, null!);
    var statements = new List<string>();
    db.Aop.OnLogExecuting = (sql, _) => statements.Add(sql);
    var checks = 0;
    void Check(bool condition, string name)
    {
        stage = name;
        if (!condition) throw new InvalidOperationException();
        checks++;
        Console.WriteLine("PASS " + name);
    }
    stage = "list";
    var page = await service.GetListAsync(new() { PageSize = 20 });
    Check(page.Items.Count == 18 && page.TotalCount == 18, "list pagination unchanged");
    Check(page.Items.First(x => x.Id == meetings[0].Id).OrganizerName == "停用组织者", "disabled organizer remains visible");
    Check(page.Items.First(x => x.Id == meetings[0].Id).RoomName == room.Name, "disabled room remains visible");
    Check(page.Items.First(x => x.Id == meetings[1].Id).OrganizerName == null &&
        page.Items.First(x => x.Id == meetings[1].Id).RoomName == null, "orphan references remain null");
    Check(page.Items.First(x => x.Id == meetings[2].Id).OrganizerName == users[1].LoginName &&
        page.Items.First(x => x.Id == meetings[2].Id).RoomName == null, "blank name fallback and optional room");
    Check(page.Items.All(x => x.MemberIds.Count == 0 && x.MemberNames.Count == 0), "list does not load member history");
    Check(statements.Count == 4 && statements.Count(sql => sql.Contains("sys_user")) == 1 &&
        statements.Count(sql => sql.Contains("oa_meeting_room")) == 1, "18 rows use one user and one room batch");
    Check(!statements.Any(sql => sql.Contains("password_hash")), "name projection excludes password hash");
    stage = "detail";
    var detail = (await service.GetAsync(meetings[0].Id))!;
    var expected = new Dictionary<Guid, string?> { [users[2].Id] = "成员姓名", [users[3].Id] = users[3].LoginName, [missingUser] = null };
    Check(detail.MemberIds.Count == 3 && detail.MemberNames.Count == 3 &&
        detail.MemberIds.Zip(detail.MemberNames).All(pair => expected[pair.First] == pair.Second), "member names align with member ids");
    Check(detail.OrganizerName == "停用组织者" && detail.RoomName == room.Name, "detail names match list");
    Check(await service.GetAsync(IdGenerator.New()) == null, "missing detail remains null");
    statements.Clear();
    var actions = await service.GetActionsAsync(meetings[0].Id);
    Check(actions.Count == 3 && actions.Single(x => x.OperatorUserId == users[1].Id).OperatorName == users[1].LoginName &&
        actions.Single(x => x.OperatorUserId == missingUser).OperatorName == null &&
        actions.Single(x => x.OperatorUserId == users[0].Id).OperatorName == "停用组织者", "action names cover fallback orphan disabled");
    Check(statements.Count(sql => sql.Contains("sys_user")) == 1, "actions use one user batch");
    statements.Clear();
    var empty = await service.GetListAsync(new() { Keyword = "does-not-exist" });
    Check(empty.Items.Count == 0 && !statements.Any(sql => sql.Contains("sys_user") || sql.Contains("oa_meeting_room")), "empty list skips reference queries");
    Check((await service.GetListAsync(new() { OrganizerUserId = users[1].Id })).Items.Single().Id == meetings[2].Id,
        "organizer filter unchanged");
    try { await service.GetActionsAsync(IdGenerator.New()); Check(false, "missing action owner rejected"); }
    catch (UserFriendlyException) { Check(true, "missing action owner rejected"); }
    Console.WriteLine($"PASS {checks} checks; isolated schema cleanup follows.");
    return 0;
}
catch (Exception error)
{
    Console.Error.WriteLine($"FAIL at {stage}: {error.GetType().Name}");
    if (error is SqlSugarException || error is InvalidOperationException)
        Console.Error.WriteLine(error.Message);
    Console.Error.WriteLine(error.StackTrace?.Split('\n').FirstOrDefault());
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
