using System.Security.Claims;
using System.Text.Json;
using Hui.Core.HttpApi;
using Hui.Core.Identifiers;
using Hui.Core.Infrastructure.Data.UnitOfWork;
using Hui.Core.Search;
using Hui.Core.Search.Entities;
using Hui.Core.System.Authorization;
using Hui.Core.System.Controllers;
using Hui.Core.System.Entities;
using Hui.Core.System.Roles;
using Hui.Core.System.Users;
using Hui.Core.UnitOfWork;
using System.Reflection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SqlSugar;
using Volo.Abp;

var stage = "configuration";
NpgsqlConnection? admin = null;
string? schema = null;
var schemaCreated = false;
try
{
    var connection = Environment.GetEnvironmentVariable("ASTER_USER_BATCH_TEST_CONNECTION");
    if (string.IsNullOrWhiteSpace(connection))
    {
        var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
        connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
    }
    var settings = new NpgsqlConnectionStringBuilder(connection);
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    schema = "user_batch_test_" + IdGenerator.New().ToString("N");
    admin = new NpgsqlConnection(settings.ConnectionString);
    await admin.OpenAsync();
    await ExecuteAsync(admin, $"create schema {schema}");
    schemaCreated = true;
    settings.SearchPath = schema;
    SqlSugarClient Client()
    {
        var client = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
            DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
        // The fixture uses the same UTC parameter convention as HuiCoreInfrastructureModule.
        client.Aop.OnExecutingChangeSql = (sql, parameters) =>
        {
            foreach (var parameter in parameters)
                if (parameter.Value is DateTime value)
                    parameter.Value = value.Kind == DateTimeKind.Local ? value.ToUniversalTime() : DateTime.SpecifyKind(value, DateTimeKind.Utc);
            return new KeyValuePair<string, SugarParameter[]>(sql, parameters);
        };
        return client;
    }
    using var db = Client();
    db.CodeFirst.InitTables(typeof(SUser), typeof(SUserInfo), typeof(SUserRole), typeof(SRole), typeof(SUserOrg),
        typeof(SOrg), typeof(SRoleFixed), typeof(SFixedRole), typeof(SRolePerm), typeof(SUserAccount),
        typeof(SRefreshToken), typeof(SearchDocument), typeof(SFuncAction), typeof(SApiAction));
    var now = DateTime.UtcNow;
    var actor = IdGenerator.New();
    var protectedId = IdGenerator.New();
    var role = new SRole { Id = IdGenerator.New(), Code = "CUSTOM_ADMIN", Name = "Fixture Admin", CreatedAt = now };
    var disabledRole = new SRole { Id = IdGenerator.New(), Code = "DISABLED_ADMIN", Name = "Disabled", Enabled = false, CreatedAt = now };
    var ordinaryRole = new SRole { Id = IdGenerator.New(), Code = "ORDINARY", Name = "Ordinary", CreatedAt = now };
    await db.Insertable(new[] { role, disabledRole, ordinaryRole }).ExecuteCommandAsync();
    var fixedRole = new SFixedRole { Id = IdGenerator.New(), Code = "ADMINISTRATOR", Name = "Administrator", CreatedAt = now };
    await db.Insertable(fixedRole).ExecuteCommandAsync();
    await db.Insertable(new[] { role, disabledRole }.Select(x => new SRoleFixed { RoleId = x.Id, FixedRoleId = fixedRole.Id, CreatedAt = now }).ToArray()).ExecuteCommandAsync();
    SUser UserRow(Guid id, short state = 0) => new() { Id = id, Account = "fixture-" + id.ToString("N"),
        LoginName = "login-" + id.ToString("N"), PasswordHash = "FIXTURE_HASH", State = state, CreatedAt = now };
    await db.Insertable(new[] { UserRow(actor, 1), UserRow(protectedId, 1) }).ExecuteCommandAsync();
    await db.Insertable(new SUserRole { UserId = protectedId, RoleId = role.Id, CreatedAt = now }).ExecuteCommandAsync();
    UserService Service(SqlSugarClient client, ISearchIndexWriter? writer = null) => new(client, new PasswordHasher<SUser>(),
        new UnitOfWork(client, NullLogger<UnitOfWork>.Instance), writer ?? new SearchIndexWriter(client));
    var service = Service(db);
    var checks = 0;
    void Check(bool condition, string name)
    {
        stage = name;
        if (!condition) throw new InvalidOperationException();
        checks++;
        Console.WriteLine("PASS " + name);
    }
    async Task<bool> Rejected(Func<Task> action)
    {
        try { await action(); return false; }
        catch (UserFriendlyException) { return true; }
    }
    async Task<Guid[]> AddUsers(int count, short state = 0)
    {
        var ids = Enumerable.Range(0, count).Select(_ => IdGenerator.New()).ToArray();
        await db.Insertable(ids.Select(id => UserRow(id, state)).ToArray()).ExecuteCommandAsync();
        await db.Insertable(ids.Select(id => new SUserInfo { UserId = id, Name = "Name", Nickname = "Nick", Bio = "Bio", CreatedAt = now }).ToArray()).ExecuteCommandAsync();
        return ids;
    }
    BatchUserInput Input(params Guid[] ids) => new() { Ids = ids.ToList() };
    var queries = new List<string>();
    db.Aop.OnLogExecuting = (sql, _) => queries.Add(sql);
    Check(await Rejected(() => service.BatchEnableAsync(Input())), "empty ids rejected");
    Check(await Rejected(() => service.BatchEnableAsync(Input(Guid.Empty))), "empty Guid rejected");
    Check(await Rejected(() => service.BatchEnableAsync(new() { Ids = null! })), "null ids rejected");
    Check(await Rejected(() => service.BatchEnableAsync(Input(Enumerable.Repeat(actor, 501).ToArray()))), "raw 501 duplicate ids rejected before dedup");
    Check(await Rejected(() => service.BatchDeleteAsync(Input(actor), Guid.Empty)), "operator required");
    var enableIds = await AddUsers(10);
    var missing = IdGenerator.New();
    queries.Clear();
    var enabled = await service.BatchEnableAsync(Input(enableIds.Concat(new[] { enableIds[0], actor, missing }).ToArray()));
    var tenCount = queries.Count;
    Check(enabled.RequestedCount == 12 && enabled.SuccessCount == 10 && enabled.UnchangedCount == 1 && enabled.MissingCount == 1
        && enabled.MissingIds.SequenceEqual(new[] { missing }), "dedup and changed unchanged missing counts");
    Check(await db.Queryable<SUser>().Where(x => enableIds.Contains(x.Id) && x.State == 1).CountAsync() == 10, "batch enables all selected inactive users");
    Check(await db.Queryable<SearchDocument>().Where(x => enableIds.Contains(x.ContentId)).CountAsync() == 10, "batch builds real search projection");
    Check(queries.Any(sql => sql.Contains("FOR UPDATE", StringComparison.OrdinalIgnoreCase)), "real PostgreSQL row lock emitted");
    var largeIds = await AddUsers(100);
    queries.Clear();
    await service.BatchEnableAsync(Input(largeIds));
    Check(queries.Count <= tenCount + 1 && queries.Count < 15, "100 user batch retains bounded SQL count without N+1");
    Console.WriteLine($"MEASURE enable SQL statements: 10 changed users={tenCount}; 100 changed users={queries.Count}; not a throughput benchmark.");
    var repeated = await service.BatchEnableAsync(Input(enableIds));
    Check(repeated.SuccessCount == 0 && repeated.UnchangedCount == 10, "repeated enable idempotent counts");
    var badState = (await AddUsers(1))[0];
    await db.Updateable<SUser>().SetColumns(x => x.State == 7).Where(x => x.Id == badState).ExecuteCommandAsync();
    Check(await Rejected(() => service.BatchEnableAsync(Input(badState))), "unknown state rejected instead of normalization");
    var deactivatedId = (await AddUsers(1, UserStates.Deactivated))[0];
    var inactivePeer = (await AddUsers(1))[0];
    Check(await Rejected(() => service.BatchEnableAsync(Input(inactivePeer, deactivatedId))), "deactivated selection rejects whole enable batch");
    Check((await db.Queryable<SUser>().Where(x => x.Id == inactivePeer).FirstAsync()).State == 0, "mixed deactivated selection leaves inactive peer unchanged");
    var rollbackId = (await AddUsers(1))[0];
    var failingWriter = new ControlledWriter(new SearchIndexWriter(db)) { ThrowAfterUpsert = true };
    try { await Service(db, failingWriter).BatchEnableAsync(Input(rollbackId)); Check(false, "expected projection failure"); }
    catch (FixtureException) { }
    Check((await db.Queryable<SUser>().Where(x => x.Id == rollbackId).FirstAsync()).State == 0, "enable failure rolls back identity change");
    Check(!await db.Queryable<SearchDocument>().Where(x => x.ContentId == rollbackId).AnyAsync(), "enable failure rolls back search insert");
    Check(await Rejected(() => service.BatchDeleteAsync(Input(enableIds[0], actor), actor)), "mixed self selection rejects entire delete");
    Check(await db.Queryable<SUser>().Where(x => x.Id == enableIds[0]).AnyAsync(), "self protection leaves ordinary user intact");
    Check(await Rejected(() => service.BatchDeleteAsync(Input(enableIds[0], protectedId), actor)), "custom role fixed ADMINISTRATOR protected");
    Check(await db.Queryable<SUser>().Where(x => x.Id == enableIds[0]).AnyAsync(), "administrator protection rejects whole batch");
    Check(await Rejected(() => service.DeleteAsync(protectedId, actor)), "single delete cannot bypass administrator protection");
    Check(await Rejected(() => service.DeleteAsync(actor, actor)), "single delete cannot bypass self protection");
    SaveUserInput Save(Guid id, short state, params Guid[] roleIds) => new() { Id = id, Account = UserRow(id).Account,
        LoginName = UserRow(id).LoginName, State = state, RoleIds = roleIds.ToList(), Name = "Updated" };
    Check(await Rejected(() => service.SaveAsync(Save(actor, 0), actor)), "single save cannot disable self");
    Check(await Rejected(() => service.SaveAsync(Save(protectedId, 0, role.Id), actor)), "single save cannot disable administrator");
    Check(await Rejected(() => service.SaveAsync(Save(protectedId, 1), actor)), "single save cannot strip administrator identity");
    Check(await service.SaveAsync(Save(protectedId, 1, role.Id), actor) == protectedId, "administrator normal profile edit remains allowed");
    Check(await Rejected(() => service.SaveAsync(Save(IdGenerator.New(), 1), actor)), "missing edit cannot resurrect deleted identity");
    Check(await Rejected(() => service.SaveAsync(Save(deactivatedId, 1), actor)), "single save cannot reactivate deactivated identity");
    var disabledAdmin = (await AddUsers(1))[0];
    await db.Insertable(new SUserRole { UserId = disabledAdmin, RoleId = disabledRole.Id, CreatedAt = now }).ExecuteCommandAsync();
    Check((await service.BatchDeleteAsync(Input(disabledAdmin), actor)).SuccessCount == 1, "disabled role does not imply effective administrator");
    var deleteIds = await AddUsers(2, 1);
    await service.BatchEnableAsync(Input(deleteIds));
    await db.Insertable(deleteIds.Select(id => new SUserOrg { UserId = id, OrgId = IdGenerator.New(), CreatedAt = now }).ToArray()).ExecuteCommandAsync();
    await db.Insertable(deleteIds.Select(id => new SUserRole { UserId = id, RoleId = ordinaryRole.Id, CreatedAt = now }).ToArray()).ExecuteCommandAsync();
    await db.Insertable(deleteIds.Select(id => new SUserAccount { Id = IdGenerator.New(), UserId = id, AccountType = "fixture", Account = "fixture", CreatedAt = now }).ToArray()).ExecuteCommandAsync();
    await db.Insertable(deleteIds.Select(id => new SRefreshToken { Id = IdGenerator.New(), UserId = id, TokenHash = "FIXTURE_TOKEN_HASH", CreatedAt = now, ExpiresAt = now.AddHours(1) }).ToArray()).ExecuteCommandAsync();
    await new SearchIndexWriter(db).UpsertManyAsync(deleteIds.Select(id => new SearchIndexDocumentInput { ContentType = "user", ContentId = id, Title = "Fixture", PublishedAt = now }).ToArray());
    var removeFailure = new ControlledWriter(new SearchIndexWriter(db)) { ThrowAfterRemove = true };
    try { await Service(db, removeFailure).BatchDeleteAsync(Input(deleteIds), actor); Check(false, "expected delete projection failure"); }
    catch (FixtureException) { }
    Check(await db.Queryable<SUser>().Where(x => deleteIds.Contains(x.Id)).CountAsync() == 2
        && await db.Queryable<SUserRole>().Where(x => deleteIds.Contains(x.UserId)).CountAsync() == 2, "delete failure rolls back identity and memberships");
    Check(await db.Queryable<SRefreshToken>().Where(x => deleteIds.Contains(x.UserId)).CountAsync() == 2
        && await db.Queryable<SearchDocument>().Where(x => deleteIds.Contains(x.ContentId)).CountAsync() == 2, "delete failure rolls back tokens and real search removal");
    queries.Clear();
    var deleted = await service.BatchDeleteAsync(Input(deleteIds.Concat(new[] { deleteIds[0], missing }).ToArray()), actor);
    Check(deleted.RequestedCount == 3 && deleted.SuccessCount == 2 && deleted.UnchangedCount == 0 && deleted.MissingCount == 1, "delete changed and missing counts");
    Check(!await db.Queryable<SUser>().Where(x => deleteIds.Contains(x.Id)).AnyAsync()
        && !await db.Queryable<SUserInfo>().Where(x => deleteIds.Contains(x.UserId)).AnyAsync(), "delete removes user and profile");
    Check(!await db.Queryable<SUserRole>().Where(x => deleteIds.Contains(x.UserId)).AnyAsync()
        && !await db.Queryable<SUserOrg>().Where(x => deleteIds.Contains(x.UserId)).AnyAsync(), "delete removes roles and organizations");
    Check(!await db.Queryable<SUserAccount>().Where(x => deleteIds.Contains(x.UserId)).AnyAsync()
        && !await db.Queryable<SRefreshToken>().Where(x => deleteIds.Contains(x.UserId)).AnyAsync()
        && !await db.Queryable<SearchDocument>().Where(x => deleteIds.Contains(x.ContentId)).AnyAsync(), "delete removes alternative accounts tokens and search");
    Check((await service.BatchDeleteAsync(Input(deleteIds), actor)).MissingCount == 2, "repeat delete reports missing without failure");
    var maximumIds = await AddUsers(500);
    Check((await service.BatchEnableAsync(Input(maximumIds))).SuccessCount == 500, "exact 500 ids accepted with real batch search write");

    UserController Controller(Guid? userId) => new(service, new UserPermissionService(db)) {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(
            userId.HasValue ? new[] { new Claim("Uid", userId.Value.ToString()) } : Array.Empty<Claim>(), "fixture")) } } };
    bool Status(IActionResult result, int code) => result is ObjectResult obj && obj.StatusCode == code;
    Check(Status(await Controller(null).BatchEnableAsync(Input(actor)), 401), "batch missing identity controller returns 401 (fixture)");
    Check(Status(await Controller(actor).BatchEnableAsync(Input(actor)), 403), "batch enable independent permission denied (fixture)");
    await db.Insertable(new SUserRole { UserId = actor, RoleId = ordinaryRole.Id, CreatedAt = now }).ExecuteCommandAsync();
    await db.Insertable(new SRolePerm { RoleId = ordinaryRole.Id, PermCode = "system.user", CreatedAt = now }).ExecuteCommandAsync();
    Check(Status(await Controller(actor).BatchDeleteAsync(Input(rollbackId)), 403), "base user permission cannot invoke batch delete (fixture)");
    await db.Insertable(new SRolePerm { RoleId = ordinaryRole.Id, PermCode = "system.user.batch-enable", CreatedAt = now }).ExecuteCommandAsync();
    Check(Status(await Controller(actor).BatchEnableAsync(Input(rollbackId)), 200), "independent enable permission works (fixture)");
    Check(Status(await Controller(actor).BatchDeleteAsync(Input(rollbackId)), 403), "enable permission does not grant delete (fixture)");
    await db.Insertable(new SRolePerm { RoleId = ordinaryRole.Id, PermCode = "system.user.batch-delete", CreatedAt = now }).ExecuteCommandAsync();
    Check(Status(await Controller(actor).BatchDeleteAsync(Input(protectedId)), 400), "authorized batch still enforces protected user (fixture)");
    Check(Status(await Controller(actor).DeleteAsync(actor), 400), "authorized single delete still enforces self (fixture)");
    Check(Status(await Controller(actor).BatchDeleteAsync(Input(rollbackId)), 200), "independent delete permission works (fixture)");

    stage = "concurrent membership save delete";
    var concurrentId = (await AddUsers(1, 1))[0];
    using (var saveDb = Client())
    using (var deleteDb = Client())
    {
        var blockedWriter = new ControlledWriter(new SearchIndexWriter(saveDb)) { BlockUpsert = true };
        var saveTask = Service(saveDb, blockedWriter).SaveAsync(Save(concurrentId, 1, role.Id), actor);
        await blockedWriter.Entered.Task.WaitAsync(TimeSpan.FromSeconds(10));
        var deleteTask = Rejected(() => Service(deleteDb).BatchDeleteAsync(Input(concurrentId), actor));
        await Task.Delay(150);
        Check(!deleteTask.IsCompleted, "delete waits for uncommitted user role edit");
        blockedWriter.Release.TrySetResult();
        await saveTask;
        Check(await deleteTask.WaitAsync(TimeSpan.FromSeconds(10)), "delete rechecks committed administrator membership after waiting");
    }
    stage = "concurrent delete save";
    var removedId = (await AddUsers(1, 1))[0];
    using (var deleteDb = Client())
    using (var saveDb = Client())
    {
        var blockedWriter = new ControlledWriter(new SearchIndexWriter(deleteDb)) { BlockRemove = true };
        var deleteTask = Service(deleteDb, blockedWriter).BatchDeleteAsync(Input(removedId), actor);
        await blockedWriter.Entered.Task.WaitAsync(TimeSpan.FromSeconds(10));
        var saveTask = Rejected(() => Service(saveDb).SaveAsync(Save(removedId, 1), actor));
        await Task.Delay(150);
        Check(!saveTask.IsCompleted, "save waits for uncommitted delete");
        blockedWriter.Release.TrySetResult();
        await deleteTask;
        Check(await saveTask.WaitAsync(TimeSpan.FromSeconds(10)), "waiting save rejects deleted row without resurrection");
    }
    Check(await Rejected(() => new RoleService(db, new UnitOfWork(db, NullLogger<UnitOfWork>.Instance)).DeleteAsync(role.Id)),
        "role deletion rechecks memberships under its role lock");
    stage = "concurrent role definition delete";
    var definitionId = (await AddUsers(1, 1))[0];
    var definitionRole = new SRole { Id = IdGenerator.New(), Code = "DEFINITION_EDIT", Name = "Definition Edit", CreatedAt = now };
    await db.Insertable(definitionRole).ExecuteCommandAsync();
    await db.Insertable(new SUserRole { UserId = definitionId, RoleId = definitionRole.Id, CreatedAt = now }).ExecuteCommandAsync();
    using (var roleDb = Client())
    using (var deleteDb = Client())
    {
        var blockedWork = new ControlledWork(new UnitOfWork(roleDb, NullLogger<UnitOfWork>.Instance));
        var saveTask = new RoleService(roleDb, blockedWork).SaveAsync(new SaveRoleInput { Id = definitionRole.Id,
            Code = definitionRole.Code, Name = definitionRole.Name, Enabled = true, FixedRoleIds = [fixedRole.Id] });
        await blockedWork.Entered.Task.WaitAsync(TimeSpan.FromSeconds(10));
        var deleteTask = Rejected(() => Service(deleteDb).BatchDeleteAsync(Input(definitionId), actor));
        await Task.Delay(150);
        Check(!deleteTask.IsCompleted, "delete waits for uncommitted role definition edit");
        blockedWork.Release.TrySetResult();
        await saveTask;
        Check(await deleteTask.WaitAsync(TimeSpan.FromSeconds(10)), "delete checks newly committed fixed administrator role definition");
    }
    stage = "seed and API registration";
    var seedRole = new SRole { Id = IdGenerator.New(), Code = "SYSTEM_ADMIN", Name = "Seed Admin", CreatedAt = now };
    await db.Insertable(seedRole).ExecuteCommandAsync();
    await db.Insertable(new[] { "batch-enable", "batch-delete" }.Select(path => new SApiAction { Id = IdGenerator.New(),
        Name = path, Controller = "User", Action = path, HttpMethod = "POST", Url = "/api/v1/admin/system/users/" + path,
        AuthType = "permission", PermissionCode = "system.user", CreatedAt = now }).ToArray()).ExecuteCommandAsync();
    await using (var isolated = new NpgsqlConnection(settings.ConnectionString))
    {
        await isolated.OpenAsync();
        await ExecuteAsync(isolated, "create unique index fixture_action_code on sys_function_action(code)");
        var seed = await File.ReadAllTextAsync("Core/sql/seed/104_user_batch_operations.sql");
        await ExecuteAsync(isolated, seed);
        await ExecuteAsync(isolated, seed);
    }
    Check(await db.Queryable<SFuncAction>().CountAsync() == 2, "batch action seed replay has no duplicates");
    Check(await db.Queryable<SRolePerm>().Where(x => x.RoleId == seedRole.Id).CountAsync() == 2, "seed grants both independent permissions once");
    Check((await db.Queryable<SApiAction>().ToListAsync()).All(x => x.PermissionCode == "system.user." + x.Action), "seed updates existing API mappings");
    var resolve = typeof(ApiActionSyncService).GetMethod("ResolveDefaultPermissionCode", BindingFlags.NonPublic | BindingFlags.Static)!;
    Check((string?)resolve.Invoke(null, ["POST", "/api/v1/admin/system/users/batch-enable"]) == "system.user.batch-enable", "startup sync maps batch enable independent permission");
    Check((string?)resolve.Invoke(null, ["POST", "/api/v1/admin/system/users/batch-delete"]) == "system.user.batch-delete", "startup sync maps batch delete independent permission");
    Check((string?)resolve.Invoke(null, ["POST", "/api/v1/admin/system/users/save"]) == "system.user", "startup sync retains ordinary user maintenance permission");
    Console.WriteLine($"{checks} checks passed; real isolated PostgreSQL; no public tables changed; HTTP pipeline not exercised.");
    return 0;
}
catch (Exception exception)
{
    Console.Error.WriteLine($"FAIL {stage}: {exception.GetType().Name}");
    Console.Error.WriteLine(exception.StackTrace);
    return 1;
}
finally
{
    if (schemaCreated && schema != null && admin != null) await ExecuteAsync(admin, $"drop schema if exists {schema} cascade");
    if (admin != null) await admin.DisposeAsync();
}

static async Task ExecuteAsync(NpgsqlConnection connection, string sql)
{
    await using var command = new NpgsqlCommand(sql, connection);
    await command.ExecuteNonQueryAsync();
}

sealed class FixtureException : Exception;

sealed class ControlledWork(IUnitOfWork inner) : IUnitOfWork
{
    public TaskCompletionSource Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public bool IsActive => inner.IsActive;
    public Task BeginAsync(CancellationToken token = default) => inner.BeginAsync(token);
    public async Task CommitAsync(CancellationToken token = default)
    {
        Entered.TrySetResult();
        await Release.Task;
        await inner.CommitAsync(token);
    }
    public Task RollbackAsync(CancellationToken token = default) => inner.RollbackAsync(token);
    public void OnCommitted(Func<CancellationToken, Task> action) => inner.OnCommitted(action);
    public void OnRollback(Func<CancellationToken, Task> action) => inner.OnRollback(action);
    public ValueTask DisposeAsync() => inner.DisposeAsync();
}

sealed class ControlledWriter(ISearchIndexWriter inner) : ISearchIndexWriter
{
    public bool ThrowAfterUpsert { get; init; }
    public bool ThrowAfterRemove { get; init; }
    public bool BlockUpsert { get; init; }
    public bool BlockRemove { get; init; }
    public TaskCompletionSource Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public Task UpsertAsync(SearchIndexDocumentInput input) => UpsertManyAsync([input]);
    public async Task UpsertManyAsync(IReadOnlyCollection<SearchIndexDocumentInput> inputs)
    {
        await inner.UpsertManyAsync(inputs);
        if (ThrowAfterUpsert) throw new FixtureException();
        if (BlockUpsert) { Entered.TrySetResult(); await Release.Task; }
    }
    public Task RemoveAsync(string contentType, Guid contentId) => RemoveManyAsync(contentType, [contentId]);
    public async Task RemoveManyAsync(string contentType, IReadOnlyCollection<Guid> ids)
    {
        await inner.RemoveManyAsync(contentType, ids);
        if (ThrowAfterRemove) throw new FixtureException();
        if (BlockRemove) { Entered.TrySetResult(); await Release.Task; }
    }
}
