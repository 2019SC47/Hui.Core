using System.Text.Json;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;
using Hui.Core.DataExport;
using Hui.Core.ERP.Admin;
using Hui.Core.ERP.Entities;
using Npgsql;
using SqlSugar;
using Volo.Abp;

NpgsqlConnection? admin = null;
string? schema = null;
var stage = "configuration";
var checks = 0;
try
{
    var connection = Environment.GetEnvironmentVariable("ASTER_ERP_EXPORT_TEST_CONNECTION");
    if (string.IsNullOrWhiteSpace(connection))
    {
        var path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Microsoft", "UserSecrets", "aster-core-httpapi-host", "secrets.json");
        using var secrets = JsonDocument.Parse(await File.ReadAllTextAsync(path));
        connection = secrets.RootElement.GetProperty("Database:ConnectionString").GetString();
    }
    var settings = new NpgsqlConnectionStringBuilder(connection);
    if (settings.Host is not ("localhost" or "127.0.0.1" or "::1") || settings.Database != "aster") return 2;
    admin = new(settings.ConnectionString); await admin.OpenAsync();
    schema = "erp_export_" + Guid.NewGuid().ToString("N");
    await Execute($"create schema {schema}"); settings.SearchPath = schema;
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString, DbType = SqlSugar.DbType.PostgreSQL,
        IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    db.CodeFirst.InitTables(typeof(ErpContract), typeof(ErpSupplier), typeof(ErpCustomer), typeof(ErpProject));
    var org = Guid.NewGuid(); var otherOrg = Guid.NewGuid(); var now = DateTime.UtcNow;
    var contracts = Enumerable.Range(0, 4).Select(index => new ErpContract { Id = Guid.NewGuid(), OrgId = index == 3 ? otherOrg : org,
        DocumentNo = "0000" + index, Title = "合同" + index, ContractType = "PURCHASE", CounterpartyType = "SUPPLIER", CounterpartyId = Guid.NewGuid(),
        Status = index == 0 ? "SIGNED" : "DRAFT", TotalAmount = 123.45m, CurrencyCode = "CNY", CreatedAt = now }).ToList();
    await db.Insertable(contracts).ExecuteCommandAsync();
    var service = new ErpContractAdminService(db, null!, null!);
    var sql = new List<string>(); db.Aop.OnLogExecuting = (text, parameters) => sql.Add(text);
    void Check(bool valid, string title) { stage = title; if (!valid) throw new InvalidOperationException(); checks++; Console.WriteLine("PASS " + title); }
    ExportRequest<ErpContractQuery> Request(ErpContractQuery filter, params string[] columns) => new() { Filters = filter,
        Layout = new() { Columns = columns.Select(column => new ExportColumnDto { ColumnId = column, Title = column }).ToList() } };
    async Task<List<List<string>>> Cells(ExportRequest<ErpContractQuery> request)
    {
        using var stream = await service.ExportAsync(org, request);
        using var workbook = SpreadsheetDocument.Open(stream, false);
        return workbook.WorkbookPart!.WorksheetParts.Single().Worksheet!.GetFirstChild<SheetData>()!.Elements<Row>()
            .Skip(1).Select(row => row.Elements<Cell>().Select(cell => cell.InnerText).ToList()).ToList();
    }
    var schemaColumns = service.GetExportSchema().Select(column => column.ColumnId).ToList();
    Check(!schemaColumns.Any(column => column.EndsWith("Id") || column is "revision" or "currentVersion"), "schema excludes IDs revisions and nested terms");
    var rows = await Cells(Request(new() { PageSize = 1 }, "documentNo", "status", "totalAmount"));
    Check(rows.Count == 3 && rows.All(row => row[0] != "00003"), "export ignores page size and enforces organization scope");
    Check(rows.Any(row => row[1] == "已签署") && rows.Any(row => row[1] == "草稿"), "contract status uses business labels");
    Check(rows.All(row => row[2] == "123.45"), "amount remains numeric decimal");
    var list = await service.GetListAsync(org, new() { PageSize = 20 });
    Check(rows.Select(row => row[0]).SequenceEqual(list.Items.Select(row => row.DocumentNo)), "list and export stable order agree");
    Check((await Cells(Request(new() { Status = " signed ", ContractType = " purchase " }, "documentNo"))).Count == 1,
        "filter normalization and combined conditions match");
    Check((await Cells(Request(new() { Keyword = "合同2" }, "documentNo"))).Single().Single() == "00002", "keyword applies to export");
    sql.Clear(); await Cells(Request(new(), "documentNo"));
    Check(sql.Count == 1 && !sql[0].Contains("COUNT("), "no labels means one bounded read without count");
    foreach (var column in new[] { "id", "currentVersion", "revision" })
    {
        sql.Clear(); var rejected = false;
        try { await Cells(Request(new(), column)); } catch (ExportValidationException) { rejected = true; }
        Check(rejected && sql.Count == 0, "unsafe column rejected before database " + column);
    }
    var orgRejected = false;
    try { await service.ExportAsync(Guid.Empty, Request(new(), "documentNo")); } catch (UserFriendlyException) { orgRejected = true; }
    Check(orgRejected, "empty organization cannot widen export scope");
    var previewRows = await Cells(Request(new(), "counterpartyName", "documentNo"));
    Check(previewRows.Count == 3 && previewRows.All(row => row[0] == ""), "missing references do not drop contracts");
    await db.Insertable(new List<ErpSupplier> {
        new() { Id = contracts[0].CounterpartyId, OrgId = org, Code = "S001", Name = "本组织供应商" },
        new() { Id = contracts[1].CounterpartyId, OrgId = otherOrg, Code = "S002", Name = "其他组织保密名称" }
    }).ExecuteCommandAsync();
    var names = await Cells(Request(new(), "documentNo", "counterpartyName"));
    Check(names.Single(row => row[0] == "00000")[1] == "本组织供应商", "own organization reference name resolved");
    Check(names.All(row => row[1] != "其他组织保密名称"), "reference lookup cannot disclose another organization name");
    sql.Clear(); var keywordRejected = false;
    try { await Cells(Request(new() { Keyword = new string('x', 201) }, "documentNo")); }
    catch (UserFriendlyException) { keywordRejected = true; }
    Check(keywordRejected && sql.Count == 0, "oversized keyword rejected before database");
    Console.WriteLine($"PASS {checks} ERP contract export checks; isolated schema cleaned; no HTTP authorization validation.");
    return 0;
    async Task Execute(string commandText) { await using var command = new NpgsqlCommand(commandText, admin); await command.ExecuteNonQueryAsync(); }
}
catch (Exception error) { Console.Error.WriteLine($"FAIL {stage}: {error.GetType().Name}"); return 1; }
finally
{
    if (admin != null) { if (schema != null) { await using var command = new NpgsqlCommand($"drop schema if exists {schema} cascade", admin); await command.ExecuteNonQueryAsync(); } await admin.DisposeAsync(); }
}
