global using Microsoft.AspNetCore.Http;
using System.Reflection;
using System.Security.Claims;
using System.Text.Json;
using Hui.Core.HttpApi.Host.Middleware;
using Hui.Core.Identifiers;
using Hui.Core.System.Authorization;
using Hui.Core.System.Entities;
using Hui.Core.System.Menus;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Routing.Patterns;
using Npgsql;
using SqlSugar;

var stage = "default permissions";
var checks = 0;
var resolver = typeof(ApiActionSyncService).GetMethod("ResolveDefaultPermissionCode", BindingFlags.Static | BindingFlags.NonPublic)!;
string? Resolve(string method, string route) => (string?)resolver.Invoke(null, [method, route]);
void Check(bool condition, string label)
{
    if (!condition) throw new InvalidOperationException(label);
    checks++;
    Console.WriteLine("PASS " + label);
}

try
{
    var cases = new (string Method, string Route, string Permission)[]
    {
        ("GET", "/api/v1/admin/crm/leads", "crm.manage"),
        ("POST", "/api/v1/admin/crm/leads/{id:guid}/activities", "crm.manage"),
        ("GET", "/api/v1/admin/qms/inspection-items", "qms.inspection.manage"),
        ("POST", "/api/v1/admin/qms/inspection-plans/save", "qms.inspection.manage"),
        ("GET", "/api/v1/admin/oa/seals", "oa.seal.manage"),
        ("POST", "/api/v1/admin/oa/seal-requests/{id:guid}/execute", "oa.seal.execute"),
        ("GET", "/api/v1/admin/oa/seal-requests", "oa.seal.manage"),
        ("GET", "/api/v1/admin/oa/supplies", "oa.supply.manage"),
        ("POST", "/api/v1/admin/oa/supplies/{id:guid}/receive", "oa.supply.stock-in"),
        ("POST", "/api/v1/admin/oa/supply-requests/{id:guid}/issue", "oa.supply.issue"),
        ("GET", "/api/v1/admin/oa/supply-flows", "oa.supply.manage"),
        ("GET", "/api/v1/admin/oa/official-documents", "oa.official-document"),
        ("POST", "/api/v1/admin/oa/official-documents/{id:guid}/issue", "oa.official-document.issue"),
        ("POST", "/api/v1/admin/oa/official-documents/{id:guid}/archive", "oa.official-document.archive"),
        ("GET", "/api/v1/admin/oa/assets", "oa.asset.manage"),
        ("GET", "/api/v1/admin/oa/certificates", "oa.certificate.manage"),
        ("GET", "/api/v1/admin/oa/visitors", "oa.visitor.manage"),
        ("GET", "/api/v1/admin/oa/vehicles", "oa.vehicle.manage"),
        ("POST", "/api/v1/admin/oa/vehicle-requests/{id:guid}/dispatch", "oa.vehicle.dispatch"),
        ("GET", "/api/v1/admin/oa/notices", "oa.manage")
    };
    foreach (var item in cases) Check(Resolve(item.Method, item.Route) == item.Permission, "default " + item.Route);
    if (!args.Contains("--database"))
    {
        Console.WriteLine($"PASS {checks} default permission checks; use --database for isolated seed/service/middleware checks.");
        return 0;
    }

    stage = "database configuration";
    var secretsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
        "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
    using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(secretsPath));
    var settings = new NpgsqlConnectionStringBuilder(secrets.RootElement.GetProperty("Database:ConnectionString").GetString());
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    await using var admin = new NpgsqlConnection(settings.ConnectionString);
    await admin.OpenAsync();
    foreach (var scenario in new[] { "fresh", "upgrade" })
    {
        stage = scenario;
        var schema = "oa_permission_test_" + IdGenerator.New().ToString("N");
        async Task ExecuteAsync(string sql)
        {
            await using var command = new NpgsqlCommand(sql, admin);
            await command.ExecuteNonQueryAsync();
        }
        await ExecuteAsync($"create schema {schema}");
        try
        {
            await ExecuteAsync($"set search_path to {schema}");
            foreach (var table in new[] { "sys_menu", "sys_menu_button", "sys_function_action", "sys_role", "sys_role_permission",
                         "sys_api_action", "sys_business_system", "sys_user_role", "sys_role_fixed_role", "sys_fixed_role" })
                await ExecuteAsync($"create table {table} (like public.{table} including all)");
            settings.SearchPath = schema;
            using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
                DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
            var permissionService = new UserPermissionService(db);
            var menuService = new MenuService(db, permissionService);
            var at = DateTime.UtcNow;
            stage = scenario + " fixture businesses and parents";
            await db.Insertable(new[] { new SBusinessSystem { Code = "oa", Name = "OA", CreatedAt = at },
                new SBusinessSystem { Code = "mall", Name = "商城", CreatedAt = at } }).ExecuteCommandAsync();
            var parents = new[] { ("admin", "oa.admin", "oa"), ("extjs", "oa.admin", "oa"), ("admin", "mall.manage", "mall") }
                .Select(item => new SMenu { Id = IdGenerator.New(), SystemCode = item.Item1, Code = item.Item2,
                    BusinessSystemCode = item.Item3, Name = item.Item2, CreatedAt = at }).ToArray();
            await db.Insertable(parents).ExecuteCommandAsync();
            var roleId = IdGenerator.New();
            var userId = IdGenerator.New();
            var strangerId = IdGenerator.New();
            stage = scenario + " fixture role and grants";
            await db.Insertable(new SRole { Id = roleId, Code = "OA_VISITOR_FIXTURE", Name = "普通访客办理角色", Enabled = true, CreatedAt = at }).ExecuteCommandAsync();
            await db.Insertable(new SUserRole { UserId = userId, RoleId = roleId, CreatedAt = at }).ExecuteCommandAsync();
            await db.Insertable(new SRolePerm { RoleId = roleId, PermCode = scenario == "upgrade" ? "oa.visitor" : "oa.visitor.manage", CreatedAt = at }).ExecuteCommandAsync();
            var legacyRoleId = IdGenerator.New();
            await db.Insertable(new SRole { Id = legacyRoleId, Code = "LEGACY_PAGES_FIXTURE", Name = "历史页面授权", CreatedAt = at }).ExecuteCommandAsync();
            var legacyCodes = new[] { "oa.seal", "oa.supply", "oa.certificate", "oa.asset", "oa.vehicle", "oa.visitor" };
            await db.Insertable(legacyCodes.Select(code => new SRolePerm { RoleId = legacyRoleId, PermCode = code, CreatedAt = at }).ToArray()).ExecuteCommandAsync();
            var root = Path.GetFullPath("Core/sql/seed");
            stage = scenario + " legacy menu and API fixtures";
            if (scenario == "upgrade")
                await ExecuteAsync(await File.ReadAllTextAsync(Path.Combine(root, "079_adminweb_oa_admin_resources_menu.sql")));
            var beforeMenu = await db.Queryable<SMenu>().FirstAsync(x => x.SystemCode == "admin" && x.Code == "oa.visitor");
            var beforeButton = await db.Queryable<SMenuButton>().FirstAsync(x => x.Code == "oa.official-document.issue");
            if (beforeButton != null)
                await db.Updateable<SMenuButton>().SetColumns(x => x.ApiActionId == beforeButton.Id).Where(x => x.Id == beforeButton.Id).ExecuteCommandAsync();
            var actionRows = cases.Take(15).Select(item => new SApiAction { Id = IdGenerator.New(),
                HttpMethod = item.Method, Url = item.Route, PermissionCode = "oa.manage", Name = "fixture", Enabled = true, CreatedAt = at }).ToList();
            actionRows.Add(new SApiAction { Id = IdGenerator.New(), HttpMethod = "POST", Url = "/api/v1/admin/oa/seals/save",
                PermissionCode = "fixture.custom.permission", Name = "custom", Enabled = true, CreatedAt = at });
            await db.Insertable(actionRows).ExecuteCommandAsync();
            foreach (var seed in new[] { "042_oa_erp_contract_permissions.sql", "043_oa_seal_permissions.sql", "050_oa_supply_permissions.sql", "058_oa_vehicle_permissions.sql" })
            {
                stage = scenario + " action fixtures " + seed;
                // 只取既有功能动作定义，避免角色/API修正掩盖新增增量的缺陷。
                var sql = await File.ReadAllTextAsync(Path.Combine(root, seed));
                await ExecuteAsync(sql[..sql.IndexOf("with role_perm", StringComparison.Ordinal)]);
            }
            var patch = await File.ReadAllTextAsync(Path.Combine(root, "122_oa_menu_permission_alignment.sql"));
            stage = scenario + " apply menu patches";
            var mallPatch = await File.ReadAllTextAsync(Path.Combine(root, "123_adminweb_mall_logistics_menu.sql"));
            await ExecuteAsync(patch);
            await ExecuteAsync(mallPatch);
            stage = scenario + " read menus and buttons";
            var menuIds = (await db.Queryable<SMenu>().ToListAsync()).ToDictionary(x => (x.SystemCode, x.Code), x => x.Id);
            var buttons = await db.Queryable<SMenuButton>().ToListAsync();
            Check(await db.Queryable<SMenu>().CountAsync(x => x.SystemCode == "extjs" && x.Component != null) == 10, scenario + " ten ExtJS pages");
            Check((await db.Queryable<SMenu>().FirstAsync(x => x.SystemCode == "admin" && x.Code == "oa.visitor")).PermissionCode == "oa.visitor.manage", scenario + " visitor permission aligned");
            Check((await db.Queryable<SMenu>().FirstAsync(x => x.SystemCode == "admin" && x.Code == "oa.visitor")).Component == "oa/visitors", scenario + " AdminWeb component preserved");
            Check((await db.Queryable<SMenu>().FirstAsync(x => x.SystemCode == "extjs" && x.Code == "oa.visitor")).Component == "oa/Visitors", scenario + " ExtJS component isolated");
            Check((await db.Queryable<SMenu>().FirstAsync(x => x.Code == "mall.logistics")).PermissionCode == "mall.manage", scenario + " mall logistics reuses permission");
            Check(!await permissionService.IsAdministratorAsync(userId), scenario + " fixture has no administrator bypass");
            var legacyPermissions = await db.Queryable<SRolePerm>().Where(x => x.RoleId == legacyRoleId).Select(x => x.PermCode).ToListAsync();
            Check(legacyCodes.All(code => legacyPermissions.Contains(code) && legacyPermissions.Contains(code + ".manage")), scenario + " all six legacy page grants migrated");
            Check(legacyPermissions.Count == 12, scenario + " legacy page migration adds no high risk grants");
            foreach (var client in new[] { "admin", "extjs" })
            {
                stage = scenario + " ordinary role menu tree " + client;
                var tree = await menuService.GetMyTreeAsync(client, userId, "oa");
                Check(tree.Single().Children.Any(x => x.Code == "oa.visitor"), scenario + " ordinary role sees visitor in " + client);
            }
            Check(await permissionService.HasApiPermissionAsync(userId, "GET", "/api/v1/admin/oa/visitors"), scenario + " ordinary role can list visitors");
            Check(!await permissionService.HasApiPermissionAsync(userId, "GET", "/api/v1/admin/oa/assets"), scenario + " other page remains denied");
            Check((await InvokeAsync(userId, "/api/v1/admin/oa/visitors", permissionService)) == (200, true), scenario + " middleware allows permitted role");
            Check((await InvokeAsync(strangerId, "/api/v1/admin/oa/visitors", permissionService)) == (403, false), scenario + " middleware denies ungranted role");
            Check((await db.Queryable<SApiAction>().FirstAsync(x => x.Url == "/api/v1/admin/oa/seals/save")).PermissionCode == "fixture.custom.permission", scenario + " custom API permission retained");
            foreach (var item in cases.Take(15))
                Check((await db.Queryable<SApiAction>().FirstAsync(x => x.Url == item.Route && x.HttpMethod == item.Method)).PermissionCode == item.Permission,
                    scenario + " migrated API " + item.Route);
            var catalog = (await menuService.GetPermissionCatalogAsync()).Single(x => x.BusinessSystemCode == "oa");
            Check(catalog.Items.Single(x => x.Code == "oa.seal.manage").Children.Any(x => x.Code == "oa.seal.execute"), scenario + " seal execute appears in permission catalog");
            foreach (var (page, action) in new[] { ("oa.official-document", "oa.official-document.issue"),
                         ("oa.official-document", "oa.official-document.archive"), ("oa.supply.manage", "oa.supply.stock-in"),
                         ("oa.supply.manage", "oa.supply.issue"), ("oa.vehicle.manage", "oa.vehicle.dispatch") })
                Check(catalog.Items.Single(x => x.Code == page).Children.Any(x => x.Code == action), scenario + " action catalog " + action);
            Check(!await permissionService.HasPermissionCodeAsync(userId, "oa.seal.execute"), scenario + " no implicit high risk grant");
            await db.Insertable(new SRolePerm { RoleId = roleId, PermCode = "oa.seal.manage", CreatedAt = at }).ExecuteCommandAsync();
            Check(!await permissionService.HasApiPermissionAsync(userId, "POST", "/api/v1/admin/oa/seal-requests/{id:guid}/execute"), scenario + " manage does not imply execute");
            Check(await InvokeAsync(userId, "/api/v1/admin/oa/seal-requests/{id:guid}/execute", permissionService, "POST") == (403, false), scenario + " middleware rejects manage-only execution");
            await db.Insertable(new SRolePerm { RoleId = roleId, PermCode = "oa.seal.execute", CreatedAt = at }).ExecuteCommandAsync();
            Check(await permissionService.HasApiPermissionAsync(userId, "POST", "/api/v1/admin/oa/seal-requests/{id:guid}/execute"), scenario + " explicit execute grant works");
            Check(await InvokeAsync(userId, "/api/v1/admin/oa/seal-requests/{id:guid}/execute", permissionService, "POST") == (200, true), scenario + " middleware permits explicit execution");
            await ExecuteAsync(patch);
            await ExecuteAsync(mallPatch);
            Check((await db.Queryable<SMenu>().ToListAsync()).All(x => menuIds[(x.SystemCode, x.Code)] == x.Id), scenario + " replay keeps menu IDs");
            Check((await db.Queryable<SMenuButton>().ToListAsync()).Count == buttons.Count &&
                (await db.Queryable<SMenuButton>().ToListAsync()).All(x => buttons.Any(old => old.Id == x.Id)), scenario + " replay keeps button IDs");
            if (beforeMenu != null) Check(menuIds[("admin", "oa.visitor")] == beforeMenu.Id, "upgrade keeps existing menu ID");
            if (beforeButton != null) Check(buttons.Any(x => x.Id == beforeButton.Id), "upgrade keeps existing button ID");
            if (beforeButton != null) Check((await db.Queryable<SMenuButton>().FirstAsync(x => x.Id == beforeButton.Id)).ApiActionId == beforeButton.Id, "upgrade keeps custom button API binding");
            Check(parents.All(parent => menuIds[(parent.SystemCode, parent.Code)] == parent.Id), scenario + " existing parent IDs retained");
            stage = scenario + " ERP master menu enable";
            checks += await ErpMasterMenuChecks.RunAsync(db, ExecuteAsync);
        }
        finally
        {
            await ExecuteAsync("set search_path to public");
            await ExecuteAsync($"drop schema {schema} cascade");
        }
    }
    Console.WriteLine($"PASS {checks} checks; isolated schemas cleaned; no public seed applied. Middleware principal is a fixture, not JWT validation.");
    return 0;
}
catch (Exception error)
{
    Console.Error.WriteLine($"FAIL {stage}: {error.GetType().Name}; " + (error is InvalidOperationException ? error.Message : "see stage"));
    Console.Error.WriteLine(error.StackTrace?.Split('\n').FirstOrDefault());
    if (error is SqlSugarException || error.StackTrace?.Contains("SqlSugarEntity") == true) Console.Error.WriteLine(error.Message);
    if (error is PostgresException postgres) Console.Error.WriteLine($"SQLSTATE={postgres.SqlState}; {postgres.MessageText}");
    return 1;
}

static async Task<(int Status, bool Called)> InvokeAsync(Guid userId, string route, UserPermissionService permissions, string method = "GET")
{
    var called = false;
    var context = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("Uid", userId.ToString())], "fixture")) };
    context.Request.Path = route;
    context.Request.Method = method;
    context.SetEndpoint(new RouteEndpoint(_ => Task.CompletedTask, RoutePatternFactory.Parse(route), 0, EndpointMetadataCollection.Empty, "fixture"));
    context.Response.Body = new MemoryStream();
    await new AdminPermissionMiddleware(_ => { called = true; return Task.CompletedTask; }).InvokeAsync(context, permissions);
    return (context.Response.StatusCode, called);
}
