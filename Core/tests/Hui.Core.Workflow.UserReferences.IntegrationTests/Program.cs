using System.Text.Json;
using System.Text.Json.Nodes;
using System.Reflection;
using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.Workflow.Admin;
using Hui.Core.Workflow;
using Hui.Core.Workflow.Admin.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using SqlSugar;
using Volo.Abp;

string? schema = null;
NpgsqlConnection? admin = null;
var stage = "configuration";
try
{
    var connection = Environment.GetEnvironmentVariable("ASTER_WORKFLOW_USER_REFERENCE_TEST_CONNECTION");
    if (string.IsNullOrWhiteSpace(connection))
    {
        var path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(path));
        connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
    }
    var settings = new NpgsqlConnectionStringBuilder(connection);
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    schema = "workflow_user_reference_test_" + IdGenerator.New().ToString("N");
    admin = new NpgsqlConnection(settings.ConnectionString);
    await admin.OpenAsync();
    await ExecuteAsync(admin, $"create schema {schema}");
    settings.SearchPath = schema;
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    db.CodeFirst.InitTables(typeof(SUser), typeof(SUserInfo), typeof(SRole), typeof(SUserRole));
    var now = DateTime.UtcNow;
    var users = Enumerable.Range(0, 3).Select(index => new SUser { Id = IdGenerator.New(), Account = "fixture-" + index,
        LoginName = "fixture-login-" + index, PasswordHash = "FIXTURE_NOT_A_PASSWORD", State = (short)(index == 0 ? 0 : 1), CreatedAt = now }).ToArray();
    await db.Insertable(users).ExecuteCommandAsync();
    await db.Insertable(new[] { new SUserInfo { UserId = users[0].Id, Name = "停用审批人", CreatedAt = now },
        new SUserInfo { UserId = users[1].Id, Name = "  ", CreatedAt = now } }).ExecuteCommandAsync();
    var statements = new List<string>();
    db.Aop.OnLogExecuting = (sql, _) => statements.Add(sql);
    var service = new WorkflowDesignerMetadataService([], [], db);
    var controller = new WorkflowMetadataAdminController(service);
    var checks = 0;
    void Check(bool condition, string name)
    {
        stage = name;
        if (!condition) throw new InvalidOperationException();
        checks++;
        Console.WriteLine("PASS " + name);
    }
    var missing = IdGenerator.New();
    var result = await service.LookupUsersAsync([users[2].Id, missing, users[0].Id, users[2].Id, users[1].Id]);
    Check(result.Select(x => x.Id).SequenceEqual(new[] { users[2].Id, missing, users[0].Id, users[1].Id }), "first occurrence order and deduplication");
    Check(result.Single(x => x.Id == users[0].Id) is { Name: "停用审批人", State: 0 }, "disabled user is visible as historical reference");
    Check(result.Single(x => x.Id == missing) is { Name: null, State: null }, "unknown reference retained without false name");
    Check(result.Single(x => x.Id == users[1].Id).Name == users[1].LoginName && result.Single(x => x.Id == users[2].Id).Name == users[2].LoginName,
        "blank name and missing profile fall back to login name");
    Check(statements.Count == 1, "one bounded user query for all references");
    Check(!statements.Any(sql => sql.Contains("password_hash") || sql.Contains("bio") || sql.Contains("avatar")), "only display projection read");
    statements.Clear();
    Check((await service.LookupUsersAsync([])).Count == 0 && statements.Count == 0, "empty lookup skips database");
    async Task<bool> RejectedAsync(Guid[] ids)
    {
        try { await service.LookupUsersAsync(ids); return false; }
        catch (UserFriendlyException) { return true; }
    }
    Check(await RejectedAsync([Guid.Empty]), "empty guid rejected");
    Check(await RejectedAsync(Enumerable.Repeat(users[0].Id, 201).ToArray()), "raw request length bounded before deduplication");
    Check(statements.Count == 0, "invalid inputs rejected before database");
    var boundary = await service.LookupUsersAsync(Enumerable.Repeat(users[0].Id, 200).ToArray());
    Check(boundary.Count == 1, "maximum request and duplicate normalization");
    var response = await controller.LookupUsersAsync([users[0].Id, missing], CancellationToken.None);
    var json = JsonSerializer.SerializeToElement(response, new JsonSerializerOptions(JsonSerializerDefaults.Web));
    Check(json.GetProperty("success").GetBoolean() && json.GetProperty("data").GetArrayLength() == 2,
        "controller emits normal api envelope");
    var fields = json.GetProperty("data")[0].EnumerateObject().Select(x => x.Name).Order().ToArray();
    Check(fields.SequenceEqual(new[] { "id", "name", "state" }), "wire projection has only three fields");
    var method = typeof(WorkflowMetadataAdminController).GetMethod(nameof(WorkflowMetadataAdminController.LookupUsersAsync))!;
    Check(typeof(WorkflowMetadataAdminController).GetCustomAttributes(typeof(AuthorizeAttribute), true).Length == 1 &&
        method.GetCustomAttributes(typeof(HttpPostAttribute), true).Cast<HttpPostAttribute>().Single().Template == "users/lookup" &&
        method.GetCustomAttributes(typeof(RequestSizeLimitAttribute), true).Length == 1, "authenticated bounded post metadata");
    var role = new SRole { Id = IdGenerator.New(), Code = "fixture-role", Name = "审批角色", Enabled = true, CreatedAt = now };
    var emptyRole = new SRole { Id = IdGenerator.New(), Code = "fixture-empty-role", Name = "空角色", Enabled = true, CreatedAt = now };
    var disabledRole = new SRole { Id = IdGenerator.New(), Code = "fixture-disabled-role", Name = "停用角色", Enabled = false, CreatedAt = now };
    await db.Insertable(new[] { role, emptyRole, disabledRole }).ExecuteCommandAsync();
    await db.Insertable(new[] { new SUserRole { UserId = users[0].Id, RoleId = role.Id, CreatedAt = now },
        new SUserRole { UserId = users[1].Id, RoleId = role.Id, CreatedAt = now },
        new SUserRole { UserId = missing, RoleId = role.Id, CreatedAt = now },
        new SUserRole { UserId = users[1].Id, RoleId = disabledRole.Id, CreatedAt = now } }).ExecuteCommandAsync();
    var runtime = new WorkflowRuntimeService(db, null!, [], null!, null!, null!);
    var nodeType = typeof(WorkflowRuntimeService).GetNestedType("FlowNode", BindingFlags.NonPublic)!;
    var resolve = typeof(WorkflowRuntimeService).GetMethod("ResolveAssigneesAsync", BindingFlags.Instance | BindingFlags.NonPublic)!;
    async Task<List<Guid>> ResolveAsync(string? type, Guid? roleId, params Guid[] ids)
    {
        var properties = new JsonObject { ["assigneeType"] = type, ["roleId"] = roleId?.ToString(),
            ["userIds"] = new JsonArray(ids.Select(id => (JsonNode?)JsonValue.Create(id.ToString())).ToArray()) };
        var node = Activator.CreateInstance(nodeType, "approval-test", "approval", "测试审批", properties)!;
        return await (Task<List<Guid>>)resolve.Invoke(runtime, [node])!;
    }
    async Task<bool> ResolveRejectedAsync(string? type, Guid? roleId, params Guid[] ids)
    {
        try { await ResolveAsync(type, roleId, ids); return false; }
        catch (UserFriendlyException) { return true; }
    }
    Check((await ResolveAsync("users", role.Id, users[2].Id)).SequenceEqual(new[] { users[2].Id }),
        "explicit users ignore stale role selection");
    Check((await ResolveAsync("role", role.Id, users[2].Id)).SequenceEqual(new[] { users[1].Id }),
        "explicit role excludes disabled and deleted members");
    Check(await ResolveRejectedAsync("role", emptyRole.Id, users[2].Id), "explicit empty role never falls back to stale users");
    Check(await ResolveRejectedAsync("role", disabledRole.Id, users[2].Id), "disabled role never falls back");
    Check(await ResolveRejectedAsync("role", Guid.Empty, users[2].Id), "empty role id rejected");
    Check(await ResolveRejectedAsync("users", null, users[1].Id, users[0].Id), "disabled fixed assignee rejects whole selection");
    Check(await ResolveRejectedAsync("users", null, users[1].Id, missing), "deleted fixed assignee rejects whole selection");
    Check(await ResolveRejectedAsync("users", null, Guid.Empty), "empty fixed user id rejected");
    Check(await ResolveRejectedAsync("users", role.Id), "empty fixed selection does not fall back to role");
    Check(await ResolveRejectedAsync("supervisor", null, users[1].Id), "unsupported assignee strategy rejected");
    Check((await ResolveAsync(null, role.Id, users[2].Id)).SequenceEqual(new[] { users[1].Id }), "legacy role priority retained");
    Check((await ResolveAsync(null, emptyRole.Id, users[2].Id)).SequenceEqual(new[] { users[2].Id }), "legacy fixed fallback retained");
    Check((await ResolveAsync("users", null, users[2].Id, users[2].Id, users[1].Id)).SequenceEqual(new[] { users[2].Id, users[1].Id }),
        "fixed assignees deduplicate in selected order");
    Console.WriteLine($"PASS {checks} checks; isolated schema cleanup follows; not HTTP authorization validation.");
    return 0;
}
catch (Exception error)
{
    Console.Error.WriteLine($"FAIL at {stage}: {error.GetType().Name}");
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
