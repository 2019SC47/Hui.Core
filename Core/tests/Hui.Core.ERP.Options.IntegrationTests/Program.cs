using System.ComponentModel.DataAnnotations;
using System.Reflection;
using System.Text.Json;
using Hui.Core.ERP.Admin;
using Hui.Core.ERP.Admin.Controllers;
using Hui.Core.ERP.Entities;
using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Npgsql;
using SqlSugar;
using Volo.Abp;

NpgsqlConnection? admin = null;
string? schema = null;
var created = false;
var stage = "configuration";
var checks = 0;
try
{
    var connection = Environment.GetEnvironmentVariable("ASTER_ERP_OPTIONS_TEST_CONNECTION");
    if (string.IsNullOrWhiteSpace(connection))
    {
        var path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
        if (File.Exists(path))
        {
            using var secret = JsonDocument.Parse(await File.ReadAllTextAsync(path));
            if (secret.RootElement.TryGetProperty("Database:ConnectionString", out var value)) connection = value.GetString();
        }
    }
    if (string.IsNullOrWhiteSpace(connection)) return 2;
    var settings = new NpgsqlConnectionStringBuilder(connection);
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    schema = "erp_options_test_" + Guid.NewGuid().ToString("N");
    admin = new NpgsqlConnection(settings.ConnectionString);
    await admin.OpenAsync();
    await ExecuteAsync(admin, $"create schema {schema}");
    created = true;
    settings.SearchPath = schema;
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    db.CodeFirst.InitTables(typeof(ErpProject), typeof(ErpSupplier), typeof(ErpCustomer), typeof(ErpWarehouse), typeof(ErpMaterial));
    var sql = new List<string>();
    db.Aop.OnLogExecuting = (statement, parameters) => sql.Add(statement);
    var orgId = Guid.NewGuid();
    var foreignOrg = Guid.NewGuid();
    var firstId = Guid.Parse("00000000-0000-0000-0000-000000000001");
    var secondId = Guid.Parse("00000000-0000-0000-0000-000000000002");
    var disabledId = Guid.Parse("00000000-0000-0000-0000-000000000003");
    var foreignId = Guid.Parse("00000000-0000-0000-0000-000000000004");
    async Task SeedAsync<T>() where T : class, new()
    {
        var rows = new List<T>();
        foreach (var fixture in new[] { (secondId, orgId, true), (firstId, orgId, true),
                     (disabledId, orgId, false), (foreignId, foreignOrg, true) })
        {
            var row = new T();
            typeof(T).GetProperty("Id")!.SetValue(row, fixture.Item1);
            typeof(T).GetProperty("OrgId")!.SetValue(row, fixture.Item2);
            (typeof(T).GetProperty("Code") ?? typeof(T).GetProperty("ProjectNo"))!.SetValue(row, "SAME");
            typeof(T).GetProperty("Name")!.SetValue(row, "候选-" + fixture.Item1.ToString("N"));
            typeof(T).GetProperty("Enabled")!.SetValue(row, fixture.Item3);
            typeof(T).GetProperty("CreatedAt")!.SetValue(row, DateTime.UtcNow);
            rows.Add(row);
        }
        await db.Insertable(rows).ExecuteCommandAsync();
    }
    await SeedAsync<ErpProject>();
    await SeedAsync<ErpSupplier>();
    await SeedAsync<ErpCustomer>();
    await SeedAsync<ErpWarehouse>();
    await SeedAsync<ErpMaterial>();
    var master = new ErpMasterAdminService(db, null!);
    var catalog = new ErpCatalogAdminService(db, null!);
    void Check(bool result, string label)
    {
        stage = label;
        if (!result) throw new InvalidOperationException();
        checks++;
        Console.WriteLine("PASS " + label);
    }
    async Task VerifyAsync<T>(string resource, Func<Guid, ErpMasterQuery, Task<PageResult<T>>> query)
    {
        Guid Id(T item) => (Guid)typeof(T).GetProperty("Id")!.GetValue(item)!;
        sql.Clear();
        var first = await query(orgId, new() { PageSize = 1 });
        var second = await query(orgId, new() { PageSize = 1, PageIndex = 2 });
        Check(first.TotalCount == 2 && second.TotalCount == 2, resource + " active and organization scope");
        Check(first.Items.Count == 1 && Id(first.Items[0]) == firstId && Id(second.Items[0]) == secondId,
            resource + " stable Code Id pagination despite reverse insertion");
        Check(sql.Count == 4 && sql.All(statement => !statement.Contains("contact_name", StringComparison.OrdinalIgnoreCase)),
            resource + " bounded page and count without heavy fields");
        var keyword = await query(orgId, new() { Keyword = " SAME " });
        Check(keyword.TotalCount == 2, resource + " trimmed code keyword");
        var byName = await query(orgId, new() { Keyword = firstId.ToString("N") });
        Check(byName.TotalCount == 1 && Id(byName.Items[0]) == firstId, resource + " name keyword");
        Check((await query(orgId, new() { Keyword = "missing" })).TotalCount == 0, resource + " keyword miss");
        Check((await query(orgId, new() { Id = disabledId })).Items.Single() is not null,
            resource + " disabled historical Id echo");
        Check((await query(orgId, new() { Id = foreignId })).TotalCount == 0, resource + " foreign Id cannot escape organization");
        Check((await query(orgId, new() { Id = disabledId, Keyword = "missing" })).TotalCount == 0,
            resource + " Id does not bypass keyword");
        Check((await query(orgId, new() { Enabled = false })).TotalCount == 2,
            resource + " Enabled cannot widen ordinary active options");
        sql.Clear();
        var rejected = false;
        try { await query(orgId, new() { Keyword = new string('x', 201) }); }
        catch (UserFriendlyException) { rejected = true; }
        Check(rejected && sql.Count == 0, resource + " overlong keyword rejected before database");
        var method = typeof(ErpMasterAdminController).GetMethod("Get" + resource + "OptionsAsync")!;
        Check(method.GetCustomAttribute<AlternativePermissionAttribute>() is not null,
            resource + " explicit consumer AlternativePermission (metadata only)");
    }
    await VerifyAsync("Project", master.GetProjectOptionsAsync);
    await VerifyAsync("Supplier", master.GetSupplierOptionsAsync);
    await VerifyAsync("Customer", master.GetCustomerOptionsAsync);
    await VerifyAsync("Warehouse", catalog.GetWarehouseOptionsAsync);
    await VerifyAsync("Material", catalog.GetMaterialOptionsAsync);
    var invalidInput = new ErpMasterQuery { Keyword = new string('x', 201) };
    Check(!Validator.TryValidateObject(invalidInput,
        new ValidationContext(invalidInput), new List<ValidationResult>(), true), "HTTP DTO keyword bound");
    Console.WriteLine($"{checks} checks passed; isolated schema cleanup follows; no public tables changed; not HTTP authorization or volume benchmark.");
    return 0;
}
catch (Exception error)
{
    Console.Error.WriteLine($"FAIL {stage}: {error.GetType().Name}");
    return 1;
}
finally
{
    if (created && admin is not null) await ExecuteAsync(admin, $"drop schema {schema} cascade");
    if (admin is not null) await admin.DisposeAsync();
}

static async Task ExecuteAsync(NpgsqlConnection connection, string sql)
{
    await using var command = new NpgsqlCommand(sql, connection);
    await command.ExecuteNonQueryAsync();
}
