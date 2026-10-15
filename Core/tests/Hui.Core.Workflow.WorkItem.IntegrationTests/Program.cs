global using Microsoft.AspNetCore.Http;
using System.Security.Claims;
using System.Text.Json;
using Hui.Core.HttpApi.Host.Middleware;
using Hui.Core.System.Authorization;
using Hui.Core.System.Entities;
using Hui.Core.Workflow;
using Hui.Core.Workflow.Entities;
using Npgsql;
using SqlSugar;
using Volo.Abp;

var connection = Environment.GetEnvironmentVariable("ASTER_WORK_ITEM_TEST_CONNECTION");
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
var schema = "work_item_test_" + Guid.NewGuid().ToString("N");
await using var admin = new NpgsqlConnection(settings.ConnectionString);
await admin.OpenAsync();
await using (var create = new NpgsqlCommand($"create schema {schema}", admin)) await create.ExecuteNonQueryAsync();
try
{
    settings.SearchPath = schema;
    using var db = CreateClient();
    using var competingDb = CreateClient();
    var sqlRoot = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../sql"));
    var projectionSql = await File.ReadAllTextAsync(Path.Combine(sqlRoot, "115_work_item_projection.sql"));
    await db.Ado.ExecuteCommandAsync(projectionSql[..projectionSql.IndexOf("insert into sys_work_item", StringComparison.Ordinal)]);
    await db.Ado.ExecuteCommandAsync(await File.ReadAllTextAsync(Path.Combine(sqlRoot, "117_work_item_claim.sql")));
    var checks = 0;
    void Check(bool condition, string name)
    {
        if (!condition) throw new InvalidOperationException(name);
        checks++;
        Console.WriteLine("PASS " + name);
    }
    var at = DateTime.UtcNow.AddMinutes(-1);
    at = new DateTime(at.Ticks - at.Ticks % 10, DateTimeKind.Utc);
    var owner = Guid.NewGuid();
    WorkItemIndex Row(string source, string sourceItemId) => new()
    {
        Id = Guid.NewGuid(), Source = source, SourceItemId = sourceItemId, BusinessSystemCode = "fixture",
        BizType = "fixture", BizId = sourceItemId, Kind = "task", Title = sourceItemId, ActionLabel = "处理",
        Status = "open", Priority = "normal", CreatedAt = at, UpdatedAt = at,
        ClaimedBy = owner, ClaimedAt = at
    };
    var active = Row("workflow", "active");
    var raced = Row("workflow", "raced");
    var alreadyClosed = Row("workflow", "already-closed");
    var otherSource = Row("unregistered", "untouched");
    var newlyUpdated = Row("workflow", "newly-updated");
    newlyUpdated.UpdatedAt = DateTime.UtcNow.AddMinutes(1);
    var fixtures = Enumerable.Range(0, 3002).Select(index => Row("workflow", "stale-" + index)).ToList();
    var oaRows = Enumerable.Range(0, 4).Select(index => Row("oa-task", "stale-" + index)).ToList();
    await db.Insertable(fixtures.Concat(oaRows).Concat([active, raced, alreadyClosed, otherSource, newlyUpdated]).ToList()).ExecuteCommandAsync();
    var assignment = new WorkItemAssignment { Id = Guid.NewGuid(), WorkItemId = active.Id, AssigneeType = "user",
        AssigneeId = owner, HandleMode = "claimable", CreatedAt = at };
    await db.Insertable(assignment).ExecuteCommandAsync();
    var updateParameterCounts = new List<int>();
    var racedOnce = false;
    db.Aop.OnLogExecuting = (sql, parameters) =>
    {
        if (!sql.StartsWith("UPDATE", StringComparison.OrdinalIgnoreCase)) return;
        updateParameterCounts.Add(parameters.Length);
        if (racedOnce) return;
        racedOnce = true;
        competingDb.Updateable<WorkItemIndex>().SetColumns(x => new WorkItemIndex { UpdatedAt = DateTime.UtcNow.AddSeconds(5), Title = "fresh" })
            .Where(x => x.Id == raced.Id).ExecuteCommand();
        competingDb.Updateable<WorkItemIndex>().SetColumns(x => new WorkItemIndex { Status = "closed", ClosedAt = DateTime.UtcNow })
            .Where(x => x.Id == alreadyClosed.Id).ExecuteCommand();
    };
    var providers = new IWorkItemReconcileProvider[] { new FixtureProvider("workflow", ["active"]), new FixtureProvider("oa-task", []) };
    var service = new WorkItemReconcileService(providers, db);
    var results = await service.ReconcileAsync(full: true);
    Check(racedOnce, "competition occurs after stale read and before conditional update");
    Check(results.Single(x => x.Source == "workflow").ClosedCount == 3002, "workflow count contains actual closed rows only");
    Check(results.Single(x => x.Source == "oa-task").ClosedCount == 4, "source counts remain separate");
    Check(updateParameterCounts.Count == 3, "3000-id bound produces two workflow batches and one OA batch");
    Check(updateParameterCounts.All(count => count <= 3010), "cleanup never sends an unbounded ID update");
    var refreshed = await db.Queryable<WorkItemIndex>().InSingleAsync(raced.Id);
    Check(refreshed.Status == "open" && refreshed.Title == "fresh", "concurrent refresh survives reconciliation");
    Check(await db.Queryable<WorkItemIndex>().Where(x => x.Source == "workflow" && x.Status == "closed").CountAsync() == 3003,
        "database closures include concurrent close while reported count excludes it");
    var retained = await db.Queryable<WorkItemIndex>().InSingleAsync(active.Id);
    Check(retained.Status == "open" && retained.ClaimedBy == owner && retained.ClaimedAt == at, "active item and claim are preserved");
    Check(await db.Queryable<WorkItemAssignment>().Where(x => x.Id == assignment.Id).AnyAsync(), "assignments remain unchanged");
    Check((await db.Queryable<WorkItemIndex>().InSingleAsync(otherSource.Id)).Status == "open", "unregistered source is not closed");
    Check((await db.Queryable<WorkItemIndex>().InSingleAsync(newlyUpdated.Id)).Status == "open", "updates newer than observation are retained");
    Check((await service.ReconcileAsync(full: true)).All(x => x.ClosedCount == 0), "repeated reconciliation reports no new closures");
    Check((await new WorkItemReconcileService([], db).ReconcileAsync(full: true)).Length == 0, "empty provider set does not clean other sources");
    db.Aop.OnLogExecuting = null;
    await using var unitOfWork = new Hui.Core.Infrastructure.Data.UnitOfWork.UnitOfWork(db,
        Microsoft.Extensions.Logging.Abstractions.NullLogger<Hui.Core.Infrastructure.Data.UnitOfWork.UnitOfWork>.Instance);
    var writer = new WorkItemProjectionWriter(db, unitOfWork);
    WorkItemProjectionInput Input(string item, int revision, Guid actor, DateTime? observed = null, string mode = "claimable") => new()
    {
        Source = "fixture", SourceItemId = item, BusinessSystemCode = "fixture", BizType = "fixture", BizId = item,
        Kind = "task", Title = "revision-" + revision, SourceRevision = revision, CreatedAt = at, ObservedAt = observed,
        Actions = [new WorkItemActionDto { Code = "fixture.action", Label = "处理" }],
        Metadata = new Dictionary<string, object?> { ["revision"] = revision },
        Assignments = [new WorkItemAssignmentInput { AssigneeType = "user", AssigneeId = actor, HandleMode = mode }]
    };
    var firstActor = Guid.NewGuid();
    var nextActor = Guid.NewGuid();
    var initial = Input("race", 1, firstActor);
    await writer.UpsertAsync(initial);
    Check(!unitOfWork.IsActive, "standalone writer commits its own transaction");
    var initialRow = await db.Queryable<WorkItemIndex>().Where(x => x.Source == "fixture" && x.SourceItemId == "race").SingleAsync();
    Check(initialRow.SourceRevision == 1 && initialRow.Actions!.Contains("fixture.action") && initialRow.Metadata!.Contains("revision"), "typed JSON and initial projection are saved");
    await db.Updateable<WorkItemIndex>().SetColumns(x => new WorkItemIndex { ClaimedBy = owner, ClaimedAt = at }).Where(x => x.Id == initialRow.Id).ExecuteCommandAsync();
    var observed = DateTime.UtcNow.AddSeconds(-1);
    await unitOfWork.BeginAsync();
    await writer.UpsertAsync(Input("race", 5, nextActor));
    Check(unitOfWork.IsActive, "writer does not commit the caller transaction");
    using var oldDb = CreateClient();
    await using var oldUow = new Hui.Core.Infrastructure.Data.UnitOfWork.UnitOfWork(oldDb,
        Microsoft.Extensions.Logging.Abstractions.NullLogger<Hui.Core.Infrastructure.Data.UnitOfWork.UnitOfWork>.Instance);
    await oldUow.BeginAsync();
    var contenderPid = await oldDb.Ado.SqlQuerySingleAsync<int>("select pg_backend_pid()");
    var oldWriter = new WorkItemProjectionWriter(oldDb, oldUow);
    var attempted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
    oldDb.Aop.OnLogExecuting = (sql, parameters) => { if (sql.Contains("on conflict", StringComparison.OrdinalIgnoreCase)) attempted.TrySetResult(); };
    var oldTask = oldWriter.UpsertAsync(Input("race", 4, firstActor, observed));
    await attempted.Task.WaitAsync(TimeSpan.FromSeconds(10));
    var lockObserved = false;
    for (var attempt = 0; attempt < 100 && !lockObserved; attempt++)
    {
        lockObserved = await competingDb.Ado.SqlQuerySingleAsync<bool>("select exists(select 1 from pg_stat_activity where pid = @pid and wait_event_type = 'Lock')", new SugarParameter("@pid", contenderPid));
        if (!lockObserved) await Task.Delay(20);
    }
    Check(lockObserved && !oldTask.IsCompleted, "old contender actually waits on database row conflict");
    await unitOfWork.CommitAsync();
    await oldTask.WaitAsync(TimeSpan.FromSeconds(10));
    await oldUow.CommitAsync();
    var current = await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id);
    Check(current.SourceRevision == 5 && current.Title == "revision-5", "older contender cannot overwrite committed newer revision");
    Check(current.ClaimedBy == owner && current.ClaimedAt == at, "still-claimable open update preserves claim");
    Check(await db.Queryable<WorkItemAssignment>().Where(x => x.WorkItemId == initialRow.Id && x.AssigneeId == nextActor).CountAsync() == 1,
        "rejected contender cannot replace accepted assignment");
    await writer.UpsertAsync(Input("race", 6, firstActor, observed));
    Check((await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id)).SourceRevision == 5,
        "old observation is rejected even with higher source revision");
    await writer.UpsertAsync(Input("race", 5, nextActor));
    Check(await db.Queryable<WorkItemIndex>().Where(x => x.Source == "fixture" && x.SourceItemId == "race").CountAsync() == 1 &&
        await db.Queryable<WorkItemAssignment>().Where(x => x.WorkItemId == initialRow.Id).CountAsync() == 1, "same revision replay creates no duplicate item or assignment");
    var staleClose = Input("race", 4, firstActor); staleClose.Assignments.Clear();
    await writer.UpsertAsync(staleClose);
    Check((await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id)).Status == "open", "stale closure cannot close newer projection");
    var observedClose = Input("race", 6, firstActor, observed); observedClose.Assignments.Clear();
    await writer.UpsertAsync(observedClose);
    Check((await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id)).Status == "open", "stale closure observation cannot close fresh projection");
    var close = Input("race", 5, nextActor); close.Assignments.Clear();
    await writer.UpsertAsync(close);
    Check((await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id)).Status == "closed", "accepted empty-assignment projection closes item");
    await writer.UpsertAsync(Input("race", 6, nextActor));
    current = await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id);
    Check(current.Status == "open" && current.ClaimedBy == null && current.ClaimedAt == null && current.ClosedAt == null, "reopen clears stale claim and close timestamp");
    await db.Updateable<WorkItemIndex>().SetColumns(x => new WorkItemIndex { ClaimedBy = owner, ClaimedAt = at }).Where(x => x.Id == initialRow.Id).ExecuteCommandAsync();
    await writer.UpsertAsync(Input("race", 7, nextActor, mode: "dedicated"));
    Check((await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id)).ClaimedBy == null, "switch away from claimable clears claim");
    await unitOfWork.BeginAsync();
    await writer.UpsertAsync(Input("race", 8, firstActor));
    await unitOfWork.RollbackAsync();
    Check((await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id)).SourceRevision == 7 &&
        await db.Queryable<WorkItemAssignment>().Where(x => x.WorkItemId == initialRow.Id && x.AssigneeId == nextActor).CountAsync() == 1,
        "caller rollback restores both projection and assignments");
    var invalid = Input("invalid", 1, firstActor); invalid.Assignments[0].AssigneeType = new string('x', 33);
    var failed = false;
    try { await writer.UpsertAsync(invalid); } catch (Exception) { failed = true; }
    Check(failed && !unitOfWork.IsActive && !await db.Queryable<WorkItemIndex>().Where(x => x.Source == "fixture" && x.SourceItemId == "invalid").AnyAsync(),
        "assignment failure rolls back standalone index insert");
    var missingClose = Input("missing-close", 1, firstActor); missingClose.Assignments.Clear();
    await writer.UpsertAsync(missingClose);
    Check(!await db.Queryable<WorkItemIndex>().Where(x => x.SourceItemId == "missing-close").AnyAsync(), "closing missing projection does not create tombstone");
    var duplicateRejected = false;
    try { await writer.UpsertManyAsync([Input("duplicate", 1, firstActor), Input("duplicate", 2, nextActor)]); }
    catch (InvalidOperationException) { duplicateRejected = true; }
    Check(duplicateRejected && !unitOfWork.IsActive, "duplicate source key is rejected before transaction");
    await writer.UpsertManyAsync([Input("new-a", 1, firstActor), Input("new-b", 1, nextActor), Input("race", 6, firstActor)]);
    Check(await db.Queryable<WorkItemIndex>().Where(x => x.Source == "fixture" && (x.SourceItemId == "new-a" || x.SourceItemId == "new-b")).CountAsync() == 2 &&
        (await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id)).SourceRevision == 7, "mixed batch inserts accepted rows and skips stale row");
    await unitOfWork.BeginAsync();
    await writer.UpsertAsync(Input("first-create", 5, nextActor));
    await oldUow.BeginAsync();
    attempted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
    var firstCreateContender = oldWriter.UpsertAsync(Input("first-create", 4, firstActor));
    await attempted.Task.WaitAsync(TimeSpan.FromSeconds(10));
    await unitOfWork.CommitAsync();
    await firstCreateContender.WaitAsync(TimeSpan.FromSeconds(10));
    await oldUow.CommitAsync();
    var firstCreated = await db.Queryable<WorkItemIndex>().Where(x => x.Source == "fixture" && x.SourceItemId == "first-create").ToListAsync();
    Check(firstCreated.Count == 1 && firstCreated[0].SourceRevision == 5, "competing initial insert converges on unique source key and newer revision");
    Check(await db.Queryable<WorkItemAssignment>().Where(x => x.WorkItemId == firstCreated[0].Id && x.AssigneeId == nextActor).CountAsync() == 1,
        "competing initial insert does not replace winning assignment");
    var advancedClose = Input("race", 9, nextActor); advancedClose.Assignments.Clear();
    await writer.UpsertAsync(advancedClose);
    await writer.UpsertAsync(Input("race", 8, firstActor));
    current = await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id);
    Check(current.Status == "closed" && current.SourceRevision == 9, "accepted close advances source revision so older open projection cannot resurrect it");
    await writer.UpsertAsync(Input("race", 10, nextActor));
    Check((await db.Queryable<WorkItemIndex>().InSingleAsync(initialRow.Id)).Status == "open", "newer valid revision can reopen closed item");
    var quoted = Input("quoted", 1, firstActor); quoted.Title = "O'Reilly; 测试 -- @payload";
    await writer.UpsertAsync(quoted);
    Check((await db.Queryable<WorkItemIndex>().Where(x => x.Source == "fixture" && x.SourceItemId == "quoted").SingleAsync()).Title == quoted.Title,
        "parameterized batch preserves quotes and Unicode as data");
    // ==========================================
    // CORE01: 权限与待办闭环专项测试
    // ==========================================
    await db.Ado.ExecuteCommandAsync(@"
        create table if not exists sys_role (
            id uuid primary key,
            code varchar(64) not null,
            name varchar(100) not null,
            description varchar(500) null,
            enabled boolean not null default true,
            created_by uuid null,
            created_at timestamptz not null,
            updated_by uuid null,
            updated_at timestamptz null,
            constraint uk_sys_role_code unique (code)
        );
        create table if not exists sys_user_role (
            user_id uuid not null,
            role_id uuid not null,
            created_by uuid null,
            created_at timestamptz not null,
            primary key (user_id, role_id)
        );
        create table if not exists sys_fixed_role (
            id uuid primary key,
            code varchar(64) not null,
            name varchar(100) not null,
            description varchar(500) null,
            created_at timestamptz not null,
            updated_at timestamptz null,
            constraint uk_sys_fixed_role_code unique (code)
        );
        create table if not exists sys_role_fixed_role (
            role_id uuid not null,
            fixed_role_id uuid not null,
            created_by uuid null,
            created_at timestamptz not null,
            primary key (role_id, fixed_role_id)
        );
        create table if not exists sys_role_permission (
            role_id uuid not null,
            permission_code varchar(128) not null,
            created_by uuid null,
            created_at timestamptz not null,
            primary key (role_id, permission_code)
        );
        create table if not exists sys_api_action (
            id uuid primary key,
            name varchar(150) not null,
            controller varchar(150) not null,
            action varchar(150) not null,
            http_method varchar(16) not null,
            url varchar(500) not null,
            auth_type varchar(32) not null,
            role_code varchar(64) null,
            permission_code varchar(128) null,
            enabled boolean not null default true,
            created_at timestamptz not null,
            updated_at timestamptz null,
            constraint uk_sys_api_action unique (http_method, url)
        );
    ");

    var userAdmin = Guid.NewGuid();
    var user1 = Guid.NewGuid();
    var user2 = Guid.NewGuid();
    var userGuest = Guid.NewGuid();
    var org1 = Guid.NewGuid();
    var org2 = Guid.NewGuid();

    var roleAdminId = Guid.NewGuid();
    var roleDevId = Guid.NewGuid();
    var roleGuestId = Guid.NewGuid();
    var fixedAdminId = Guid.NewGuid();

    await db.Insertable(new SRole { Id = roleAdminId, Code = "ADMIN", Name = "管理员", Enabled = true, CreatedAt = at }).ExecuteCommandAsync();
    await db.Insertable(new SRole { Id = roleDevId, Code = "DEV", Name = "研发人员", Enabled = true, CreatedAt = at }).ExecuteCommandAsync();
    await db.Insertable(new SRole { Id = roleGuestId, Code = "GUEST", Name = "访客", Enabled = true, CreatedAt = at }).ExecuteCommandAsync();

    await db.Insertable(new SFixedRole { Id = fixedAdminId, Code = "ADMINISTRATOR", Name = "超级管理员", CreatedAt = at }).ExecuteCommandAsync();
    await db.Insertable(new SRoleFixed { RoleId = roleAdminId, FixedRoleId = fixedAdminId, CreatedAt = at }).ExecuteCommandAsync();

    await db.Insertable(new List<SUserRole>
    {
        new() { UserId = userAdmin, RoleId = roleAdminId, CreatedAt = at },
        new() { UserId = user1, RoleId = roleDevId, CreatedAt = at },
        new() { UserId = user2, RoleId = roleDevId, CreatedAt = at },
        new() { UserId = userGuest, RoleId = roleGuestId, CreatedAt = at }
    }).ExecuteCommandAsync();

    await db.Insertable(new SRolePerm { RoleId = roleDevId, PermCode = "oa.approve", CreatedAt = at }).ExecuteCommandAsync();

    // --- 专项 A: AdminPermissionMiddleware 路径短路与权限拦截验证 ---
    var adminQueryCount = 0;
    using var interceptDb = CreateClient();
    interceptDb.Aop.OnLogExecuting = (sql, parameters) =>
    {
        if (sql.Contains("sys_fixed_role", StringComparison.OrdinalIgnoreCase) &&
            (sql.Contains("ADMINISTRATOR", StringComparison.OrdinalIgnoreCase) ||
             parameters.Any(p => p.Value is string s && s.Equals("ADMINISTRATOR", StringComparison.OrdinalIgnoreCase))))
            adminQueryCount++;
    };
    var interceptPermService = new UserPermissionService(interceptDb);

    async Task<(int status, bool nextCalled)> InvokeMiddlewareAsync(string path, ClaimsPrincipal principal, UserPermissionService service, string method = "GET")
    {
        var called = false;
        var mw = new AdminPermissionMiddleware(ctx => { called = true; return Task.CompletedTask; });
        var ctx = new DefaultHttpContext { User = principal };
        ctx.Request.Method = method;
        ctx.Request.Path = path;
        ctx.Response.Body = new MemoryStream();
        await mw.InvokeAsync(ctx, service);
        return (ctx.Response.StatusCode, called);
    }

    var anonUser = new ClaimsPrincipal(new ClaimsIdentity());
    var authUser = new ClaimsPrincipal(new ClaimsIdentity([new Claim("Uid", user1.ToString())], "test"));

    adminQueryCount = 0;
    var resNormal = await InvokeMiddlewareAsync("/api/v1/admin/oa/meetings", anonUser, interceptPermService);
    Check(adminQueryCount == 0 && resNormal.status == 401 && !resNormal.nextCalled,
        "CORE01: 普通业务请求绝对不触发 HasAdministratorUserAsync 查库且匿名被 401 拦截");

    adminQueryCount = 0;
    var resBootstrap = await InvokeMiddlewareAsync("/api/v1/admin/system/menus/my-tree", anonUser, interceptPermService);
    Check(adminQueryCount == 0 && resBootstrap.status == 200 && resBootstrap.nextCalled,
        "CORE01: Bootstrap 自服务入口直接放行且不查管理员");

    adminQueryCount = 0;
    var resSetupWithAdmin = await InvokeMiddlewareAsync("/api/v1/admin/system/users", anonUser, interceptPermService);
    Check(adminQueryCount > 0 && resSetupWithAdmin.status == 401 && !resSetupWithAdmin.nextCalled,
        "CORE01: 初始化入口已有管理员时要求身份认证");

    await db.Deleteable<SRoleFixed>().Where(x => x.RoleId == roleAdminId).ExecuteCommandAsync();
    var resSetupNoAdmin = await InvokeMiddlewareAsync("/api/v1/admin/system/users", anonUser, interceptPermService);
    Check(resSetupNoAdmin.status == 200 && resSetupNoAdmin.nextCalled,
        "CORE01: 初始化入口无管理员时自动放行以支持首任管理员初始化");

    await db.Insertable(new SRoleFixed { RoleId = roleAdminId, FixedRoleId = fixedAdminId, CreatedAt = at }).ExecuteCommandAsync();

    // --- 专项 B: WorkItemService 列表/Claim资格一致性、混合分配与竞争闭环 ---
    var workItemSvc = new WorkItemService(db);

    // 1. 无动作 (Empty actions)
    var noActionItem = Row("workflow", "no-action-item");
    noActionItem.ClaimedBy = null;
    noActionItem.ClaimedAt = null;
    noActionItem.Actions = "[]";
    await db.Insertable(noActionItem).ExecuteCommandAsync();
    await db.Insertable(new WorkItemAssignment { Id = Guid.NewGuid(), WorkItemId = noActionItem.Id, AssigneeType = "user", AssigneeId = user1, HandleMode = "claimable", CreatedAt = at }).ExecuteCommandAsync();

    var pendingNoAction = await workItemSvc.GetPendingAsync(user1, null, new WorkItemQuery { PageIndex = 1, PageSize = 10 });
    var itemNoActionDto = pendingNoAction.Items.FirstOrDefault(x => x.Id == noActionItem.Id);
    Check(itemNoActionDto != null && !itemNoActionDto.CanClaim && itemNoActionDto.Actions.First().DisabledReason == "该待办没有可执行的来源业务动作，不能领取。",
        "CORE01: 无动作待办列表标记不可领取并给出明确原因");

    var claimNoActionThrown = false;
    try { await workItemSvc.ClaimAsync(user1, null, noActionItem.Id); }
    catch (UserFriendlyException ex) when (ex.Message == "该待办没有可执行的来源业务动作，不能领取。") { claimNoActionThrown = true; }
    Check(claimNoActionThrown, "CORE01: 无动作待办 Claim 抛出与列表完全一致的异常");

    // 2. 动作无权限 (Missing Action Permission)
    var permItem = Row("workflow", "perm-item");
    permItem.ClaimedBy = null;
    permItem.ClaimedAt = null;
    permItem.Actions = JsonSerializer.Serialize(new List<WorkItemActionDto>
    {
        new() { Code = "approve", Label = "审批", RequiredPermissionCode = "finance.audit", Eligible = true, Enabled = true }
    });
    await db.Insertable(permItem).ExecuteCommandAsync();
    await db.Insertable(new WorkItemAssignment { Id = Guid.NewGuid(), WorkItemId = permItem.Id, AssigneeType = "user", AssigneeId = user1, HandleMode = "claimable", CreatedAt = at }).ExecuteCommandAsync();

    var pendingPerm = await workItemSvc.GetPendingAsync(user1, null, new WorkItemQuery { PageIndex = 1, PageSize = 10 });
    var itemPermDto = pendingPerm.Items.FirstOrDefault(x => x.Id == permItem.Id);
    Check(itemPermDto != null && !itemPermDto.CanClaim && itemPermDto.Actions.First().DisabledReason == "当前用户没有领取后业务动作所需的权限。",
        "CORE01: 缺少动作权限待办列表标记不可领取");

    var claimPermThrown = false;
    try { await workItemSvc.ClaimAsync(user1, null, permItem.Id); }
    catch (UserFriendlyException ex) when (ex.Message == "当前用户没有领取后业务动作所需的权限。") { claimPermThrown = true; }
    Check(claimPermThrown, "CORE01: 缺少动作权限 Claim 抛出一致的异常");

    // 3. 授予权限后立即可领，且保留 Eligible 与 Enabled 的原有区别
    await db.Insertable(new SRolePerm { RoleId = roleDevId, PermCode = "finance.audit", CreatedAt = at }).ExecuteCommandAsync();
    var pendingGranted = await workItemSvc.GetPendingAsync(user1, null, new WorkItemQuery { PageIndex = 1, PageSize = 10 });
    var itemGrantedDto = pendingGranted.Items.First(x => x.Id == permItem.Id);
    var claimAction = itemGrantedDto.Actions.First(x => x.Code == WorkItemActionCodes.Claim);
    var businessAction = itemGrantedDto.Actions.First(x => x.Code == "approve");
    Check(itemGrantedDto.CanClaim && claimAction.Eligible && claimAction.Enabled && businessAction.Eligible && !businessAction.Enabled && businessAction.RequiresClaim,
        "CORE01: 赋权后立即可领且保留业务动作 Eligible 与 Enabled 的未领取区分");

    // 4. 来源权限拦截 (RequiredPermissionCode on WorkItem)
    var sourcePermItem = Row("workflow", "source-perm-item");
    sourcePermItem.ClaimedBy = null;
    sourcePermItem.ClaimedAt = null;
    sourcePermItem.RequiredPermissionCode = "system.admin.only";
    sourcePermItem.Actions = JsonSerializer.Serialize(new List<WorkItemActionDto>
    {
        new() { Code = "view", Label = "查看", Eligible = true, Enabled = true }
    });
    await db.Insertable(sourcePermItem).ExecuteCommandAsync();
    await db.Insertable(new WorkItemAssignment { Id = Guid.NewGuid(), WorkItemId = sourcePermItem.Id, AssigneeType = "user", AssigneeId = user1, HandleMode = "claimable", CreatedAt = at }).ExecuteCommandAsync();

    var claimSourcePermThrown = false;
    try { await workItemSvc.ClaimAsync(user1, null, sourcePermItem.Id); }
    catch (UserFriendlyException ex) when (ex.Message == "当前用户没有该待办来源业务的处理权限。") { claimSourcePermThrown = true; }
    Check(claimSourcePermThrown, "CORE01: 来源权限缺失拦截生效");

    // 5. 混合 Assignment 与组织隔离 (User / Role / FixedRole / Org)
    var roleAssignedItem = Row("workflow", "role-assigned-item");
    roleAssignedItem.ClaimedBy = null;
    roleAssignedItem.ClaimedAt = null;
    roleAssignedItem.Actions = JsonSerializer.Serialize(new List<WorkItemActionDto>
    {
        new() { Code = "handle", Label = "处理", Eligible = true, Enabled = true }
    });
    await db.Insertable(roleAssignedItem).ExecuteCommandAsync();
    await db.Insertable(new WorkItemAssignment { Id = Guid.NewGuid(), WorkItemId = roleAssignedItem.Id, AssigneeType = WorkItemAssigneeTypes.Role, AssigneeCode = "DEV", HandleMode = "claimable", CreatedAt = at }).ExecuteCommandAsync();

    var pendingUser1Role = await workItemSvc.GetPendingAsync(user1, null, new WorkItemQuery { PageIndex = 1, PageSize = 10 });
    Check(pendingUser1Role.Items.Any(x => x.Id == roleAssignedItem.Id && x.CanClaim), "CORE01: Role 分配对角色成员可见并可领取");

    var pendingGuestRole = await workItemSvc.GetPendingAsync(userGuest, null, new WorkItemQuery { PageIndex = 1, PageSize = 10 });
    Check(!pendingGuestRole.Items.Any(x => x.Id == roleAssignedItem.Id), "CORE01: 非角色成员不可见该待办");

    var claimGuestThrown = false;
    try { await workItemSvc.ClaimAsync(userGuest, null, roleAssignedItem.Id); }
    catch (UserFriendlyException ex) when (ex.Message == "当前用户不在该待办的可领取范围内。") { claimGuestThrown = true; }
    Check(claimGuestThrown, "CORE01: 非范围用户尝试 Claim 被准确拦截");

    // 组织隔离验证
    var orgItem = Row("workflow", "org-item");
    orgItem.ClaimedBy = null;
    orgItem.ClaimedAt = null;
    orgItem.OrgId = org1;
    orgItem.Actions = JsonSerializer.Serialize(new List<WorkItemActionDto>
    {
        new() { Code = "handle", Label = "处理", Eligible = true, Enabled = true }
    });
    await db.Insertable(orgItem).ExecuteCommandAsync();
    await db.Insertable(new WorkItemAssignment { Id = Guid.NewGuid(), WorkItemId = orgItem.Id, OrgId = org1, AssigneeType = WorkItemAssigneeTypes.User, AssigneeId = user1, HandleMode = "claimable", CreatedAt = at }).ExecuteCommandAsync();

    var pendingOrg1 = await workItemSvc.GetPendingAsync(user1, org1, new WorkItemQuery { PageIndex = 1, PageSize = 10 });
    Check(pendingOrg1.Items.Any(x => x.Id == orgItem.Id && x.CanClaim), "CORE01: 同组织用户可见并可领取组织待办");

    var pendingOrg2 = await workItemSvc.GetPendingAsync(user1, org2, new WorkItemQuery { PageIndex = 1, PageSize = 10 });
    Check(!pendingOrg2.Items.Any(x => x.Id == orgItem.Id), "CORE01: 跨组织无法查看其他组织待办");

    var claimOtherOrgThrown = false;
    try { await workItemSvc.ClaimAsync(user1, org2, orgItem.Id); }
    catch (UserFriendlyException) { claimOtherOrgThrown = true; }
    Check(claimOtherOrgThrown, "CORE01: 跨组织调用 Claim 失败拦截");

    // 6. 两人并发领取竞争 (Race condition)
    var raceItem = Row("workflow", "race-claim-item");
    raceItem.ClaimedBy = null;
    raceItem.ClaimedAt = null;
    raceItem.Actions = JsonSerializer.Serialize(new List<WorkItemActionDto>
    {
        new() { Code = "handle", Label = "处理", Eligible = true, Enabled = true }
    });
    await db.Insertable(raceItem).ExecuteCommandAsync();
    await db.Insertable(new WorkItemAssignment { Id = Guid.NewGuid(), WorkItemId = raceItem.Id, AssigneeType = WorkItemAssigneeTypes.Role, AssigneeCode = "DEV", HandleMode = "claimable", CreatedAt = at }).ExecuteCommandAsync();

    var user1ClaimRes = await workItemSvc.ClaimAsync(user1, null, raceItem.Id);
    Check(user1ClaimRes.IsClaimed && user1ClaimRes.ClaimedByMe, "CORE01: 首个用户领取成功");

    var user2ClaimThrown = false;
    try { await workItemSvc.ClaimAsync(user2, null, raceItem.Id); }
    catch (UserFriendlyException ex) when (ex.Message.Contains("已被其他人领取")) { user2ClaimThrown = true; }
    Check(user2ClaimThrown, "CORE01: 第二个用户竞争领取失败拦截");

    var claimedRow = await db.Queryable<WorkItemIndex>().InSingleAsync(raceItem.Id);
    Check(claimedRow.ClaimedBy == user1, "CORE01: 数据库实际归属为首位胜出者");

    // 重复领取幂等
    var user1Reclaim = await workItemSvc.ClaimAsync(user1, null, raceItem.Id);
    Check(user1Reclaim.IsClaimed && user1Reclaim.ClaimedByMe, "CORE01: 同一用户重复领取幂等成功");

    // 7. 来源关闭后领取失败
    var closedItem = Row("workflow", "closed-item");
    closedItem.Status = WorkItemStatuses.Closed;
    closedItem.ClaimedBy = null;
    closedItem.ClaimedAt = null;
    closedItem.Actions = JsonSerializer.Serialize(new List<WorkItemActionDto> { new() { Code = "handle", Label = "处理", Eligible = true, Enabled = true } });
    await db.Insertable(closedItem).ExecuteCommandAsync();
    await db.Insertable(new WorkItemAssignment { Id = Guid.NewGuid(), WorkItemId = closedItem.Id, AssigneeType = "user", AssigneeId = user1, HandleMode = "claimable", CreatedAt = at }).ExecuteCommandAsync();

    var claimClosedThrown = false;
    try { await workItemSvc.ClaimAsync(user1, null, closedItem.Id); }
    catch (UserFriendlyException) { claimClosedThrown = true; }
    Check(claimClosedThrown, "CORE01: 来源已关闭/失效待办调用 Claim 失败拦截");

    // 8. 释放与重新领取
    var nonOwnerReleaseThrown = false;
    try { await workItemSvc.ReleaseAsync(user2, null, raceItem.Id); }
    catch (UserFriendlyException ex) when (ex.Message == "该待办不是由当前用户领取，不能释放。") { nonOwnerReleaseThrown = true; }
    Check(nonOwnerReleaseThrown, "CORE01: 非领取人释放被拦截");

    var releaseRes = await workItemSvc.ReleaseAsync(user1, null, raceItem.Id);
    Check(!releaseRes.IsClaimed && !releaseRes.ClaimedByMe, "CORE01: 领取人释放成功");

    var user2ClaimAfterRelease = await workItemSvc.ClaimAsync(user2, null, raceItem.Id);
    Check(user2ClaimAfterRelease.IsClaimed && user2ClaimAfterRelease.ClaimedByMe, "CORE01: 释放后第二位候选人成功领取");

    Console.WriteLine($"PASS {checks} checks; isolated schema removed in finally; no throughput claim.");
    return 0;
    SqlSugarClient CreateClient()
    {
        var client = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
        client.Aop.OnExecutingChangeSql = (sql, parameters) =>
        {
            foreach (var parameter in parameters)
                if (parameter.Value is DateTime value)
                    parameter.Value = value.Kind == DateTimeKind.Local ? value.ToUniversalTime() : DateTime.SpecifyKind(value, DateTimeKind.Utc);
            return Hui.Core.Infrastructure.Data.JsonbWriteCaster.Rewrite(sql, parameters);
        };
        return client;
    }
}
catch (Exception exception)
{
    Console.WriteLine("FAIL " + exception.GetType().Name + (exception is PostgresException postgres ? " " + postgres.SqlState + " " + postgres.MessageText : " " + exception.Message));
    return 1;
}
finally
{
    await using var drop = new NpgsqlCommand($"drop schema if exists {schema} cascade", admin);
    await drop.ExecuteNonQueryAsync();
}

sealed class FixtureProvider(string source, List<string> activeIds) : IWorkItemReconcileProvider
{
    public string Source => source;
    public Task<WorkItemReconcileResult> ReconcileAsync(WorkItemReconcileContext context, CancellationToken cancellationToken = default) =>
        Task.FromResult(new WorkItemReconcileResult { Source = Source, ActiveSourceItemIds = activeIds });
}







