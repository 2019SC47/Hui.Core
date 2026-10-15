using System.Security.Claims;
using Hui.Core.HttpApi;
using Hui.Core.System.Authorization;
using Hui.Core.System.Controllers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Globalization;
using System.Text.Json;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;
using DocumentFormat.OpenXml.Validation;
using Hui.Core.DataExport;
using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.System.Users;
using Npgsql;
using SqlSugar;
using Volo.Abp;

var stage = "configuration";
NpgsqlConnection? admin = null;
string? schema = null;
var created = false;
try
{
    var connection = Environment.GetEnvironmentVariable("ASTER_USER_EXPORT_TEST_CONNECTION");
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
    schema = "user_export_test_" + IdGenerator.New().ToString("N");
    stage = "isolated schema";
    admin = new NpgsqlConnection(settings.ConnectionString);
    await admin.OpenAsync();
    await ExecuteAsync(admin, $"create schema {schema}");
    created = true;
    settings.SearchPath = schema;
    using var db = new SqlSugarClient(new ConnectionConfig { ConnectionString = settings.ConnectionString,
        DbType = SqlSugar.DbType.PostgreSQL, IsAutoCloseConnection = true, InitKeyType = InitKeyType.Attribute });
    AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", false);
    db.CodeFirst.InitTables(typeof(SUser), typeof(SUserInfo), typeof(SUserRole), typeof(SRole), typeof(SUserOrg), typeof(SOrg), typeof(SRoleFixed), typeof(SFixedRole), typeof(SRolePerm));
    var sqlQueries = new List<string>();
    db.Aop.OnLogExecuting = (sql, parameters) => sqlQueries.Add(sql);
    var at = new DateTime(2026, 10, 5, 0, 30, 0, DateTimeKind.Utc);
    var users = Enumerable.Range(0, 6).Select(index => new SUser {
        Id = IdGenerator.New(), Account = index == 0 ? "000001" : "fixture-account-" + index,
        LoginName = "fixture-login-" + index, State = (short)(index % 2), PasswordHash = "FIXTURE_HASH_NOT_A_REAL_PASSWORD",
        CreatedAt = at.AddMinutes(index / 2), LastLoginAt = index == 0 ? at : null,
        Remark = index == 0 ? "完整备注\n=SUM(1,2)" : null
    }).ToList();
    await db.Insertable(users).ExecuteCommandAsync();
    await db.Insertable(users.Take(5).Select((user, index) => new SUserInfo {
        UserId = user.Id, Name = "fixture-name-" + index, Nickname = "fixture-nickname-" + index, CreatedAt = at
    }).ToList()).ExecuteCommandAsync();
    var roles = new[] { new SRole { Id = IdGenerator.New(), Code = "fixture-role-a", Name = "Role B", CreatedAt = at },
        new SRole { Id = IdGenerator.New(), Code = "fixture-role-b", Name = "Role A", CreatedAt = at } };
    var orgs = new[] { new SOrg { Id = IdGenerator.New(), Code = "fixture-org-a", Name = "Org B", CreatedAt = at },
        new SOrg { Id = IdGenerator.New(), Code = "fixture-org-b", Name = "Org A", CreatedAt = at } };
    await db.Insertable(roles).ExecuteCommandAsync();
    await db.Insertable(orgs).ExecuteCommandAsync();
    await db.Insertable(roles.Select(role => new SUserRole { UserId = users[0].Id, RoleId = role.Id, CreatedAt = at }).ToList()).ExecuteCommandAsync();
    await db.Insertable(orgs.Select(org => new SUserOrg { UserId = users[0].Id, OrgId = org.Id, CreatedAt = at }).ToList()).ExecuteCommandAsync();
    await db.Insertable(new SUserRole { UserId = users[1].Id, RoleId = IdGenerator.New(), CreatedAt = at }).ExecuteCommandAsync();
    await db.Insertable(new SUserOrg { UserId = users[1].Id, OrgId = IdGenerator.New(), CreatedAt = at }).ExecuteCommandAsync();
    var service = new UserService(db, null!, null!, null!);
    var listService = service;
    var checks = 0;
    void Check(bool condition, string name)
    {
        stage = name;
        if (!condition) throw new InvalidOperationException();
        checks++;
        Console.WriteLine("PASS " + name);
    }
    async Task<bool> RejectedAsync(ExportRequest<UserListInput> input)
    {
        try { using var ignored = await service.ExportAsync(input); return false; }
        catch (Exception error) when (error is UserFriendlyException or ExportValidationException) { return true; }
    }
    async Task<List<string>> ExportAccountsAsync(UserListInput filter)
    {
        using var output = await service.ExportAsync(Input(filter));
        using var document = SpreadsheetDocument.Open(output, false);
        return document.WorkbookPart!.WorksheetParts.Single().Worksheet!.GetFirstChild<SheetData>()!
            .Elements<Row>().Skip(1).Select(row => row.Elements<Cell>().Single().InnerText).ToList();
    }
    async Task<List<string>> ListAccountsAsync(UserListInput filter)
    {
        var result = await listService.GetListAsync(new() { Keyword = filter.Keyword, State = filter.State,
            SortBy = filter.SortBy, SortDescending = filter.SortDescending, PageSize = 100 });
        return result.Items!.Select(user => user.Account).ToList();
    }
    stage = "default ordering";
    var accounts = await ExportAccountsAsync(new());
    Check(accounts.SequenceEqual(await ListAccountsAsync(new())), "default export order equals paged list order");
    var expected = await db.Queryable<SUser>().OrderBy(user => user.CreatedAt, OrderByType.Desc)
        .OrderBy(user => user.Id, OrderByType.Desc).Select(user => user.Account).ToListAsync();
    Check(accounts.SequenceEqual(expected), "default order is created time then identifier descending");
    foreach (var keyword in new[] { "000001", "fixture-login-2", "fixture-name-3", "fixture-nickname-4" })
    {
        var filter = new UserListInput { Keyword = " " + keyword + " " };
        var matches = await ExportAccountsAsync(filter);
        Check(matches.Count == 1 && matches.SequenceEqual(await ListAccountsAsync(filter)), "keyword business field " + checks);
    }
    var disabled = await ExportAccountsAsync(new() { State = 0 });
    Check(disabled.Count == 3 && disabled.SequenceEqual(await ListAccountsAsync(new() { State = 0 })), "state filter agrees with list");
    Check((await ExportAccountsAsync(new() { Keyword = "fixture-login-2", State = 1 })).Count == 0, "keyword and state combine rather than override");
    foreach (var sort in new[] { "account", "loginName", "name", "state", "lastLoginAt" })
    foreach (var descending in new[] { false, true })
    {
        var filter = new UserListInput { SortBy = sort, SortDescending = descending };
        Check((await ExportAccountsAsync(filter)).SequenceEqual(await ListAccountsAsync(filter)), "sort agrees with list: " + sort + (descending ? " desc" : " asc"));
    }
    stage = "xlsx shape and business values";
    var layout = new ExportLayoutDto { TimeZone = "Asia/Hong_Kong", Columns = [
        new() { Title = "基本信息", Children = [Leaf("state", "状态"), Leaf("account", "账号"), Leaf("name", "姓名")] },
        Leaf("lastLoginAt", "最后登录"), Leaf("remark", "备注")
    ] };
    using (var output = await service.ExportAsync(new() { Filters = new() { SortBy = "account" }, Layout = layout }))
    using (var document = SpreadsheetDocument.Open(output, false))
    {
        Check(!new OpenXmlValidator().Validate(document).Any(), "xlsx conforms to OpenXML schema");
        var sheet = document.WorkbookPart!.WorksheetParts.Single().Worksheet!;
        var rows = sheet.GetFirstChild<SheetData>()!.Elements<Row>().ToList();
        Check(rows.Count == 8, "all matched rows exported independent of page size");
        Check(rows[0].Elements<Cell>().Select(cell => cell.InnerText).SequenceEqual(new[] { "基本信息", "最后登录", "备注" })
            && rows[1].Elements<Cell>().Select(cell => cell.InnerText).SequenceEqual(new[] { "状态", "账号", "姓名" }), "grouped titles and visible column order");
        Check(sheet.GetFirstChild<MergeCells>()!.Elements<MergeCell>().Select(cell => cell.Reference!.Value)
            .Order().SequenceEqual(new[] { "A1:C1", "D1:D2", "E1:E2" }), "multi-level header merges");
        var first = rows[2].Elements<Cell>().ToList();
        Check(first[0].InnerText == "停用" && rows.Skip(2).SelectMany(row => row.Elements<Cell>().Take(1)).Any(cell => cell.InnerText == "启用"), "state uses business labels");
        Check(first[1].InnerText == "000001" && first[1].DataType?.Value == CellValues.InlineString, "leading zero account preserved as text");
        var date = DateTime.FromOADate(double.Parse(first[3].InnerText, CultureInfo.InvariantCulture));
        Check(date == new DateTime(2026, 10, 5, 8, 30, 0) && first[3].DataType?.Value != CellValues.InlineString, "Hong Kong date is numeric Excel date");
        Check(first[4].InnerText == users[0].Remark && first[4].CellFormula is null, "full multiline remark remains text without a formula");
        Check(rows.Skip(3).All(row => string.IsNullOrEmpty(row.Elements<Cell>().ElementAt(3).InnerText)), "null dates remain empty");
        var text = sheet.OuterXml;
        Check(!text.Contains(users[0].PasswordHash) && !users.Any(user => text.Contains(user.Id.ToString())), "workbook contains neither password hashes nor identifiers");
        Check(rows.Skip(2).All(row => row.Elements<Cell>().Count() == 5), "unselected columns are absent");
    }
    foreach (var (formatId, expectedFormat) in new[] { ("dateTimeMinute", "yyyy-mm-dd hh:mm"), ("dateTimeSecond", "yyyy-mm-dd hh:mm:ss"), ("date", "yyyy-mm-dd") })
    {
        using var output = await service.ExportAsync(new() { Filters = new() { Keyword = "000001" },
            Layout = new() { TimeZone = "Asia/Hong_Kong", Columns = [new() { ColumnId = "lastLoginAt", Title = "最后登录", FormatId = formatId }] } });
        using var document = SpreadsheetDocument.Open(output, false);
        Check(document.WorkbookPart!.WorkbookStylesPart!.Stylesheet!.NumberingFormats!.Elements<NumberingFormat>()
            .Any(format => format.FormatCode?.Value == expectedFormat), "allowlisted date display format " + formatId);
    }
    sqlQueries.Clear();
    Check(await RejectedAsync(new() { Layout = new() { Columns = [new() { ColumnId = "account", Title = "账号", FormatId = "date" }] } })
        && sqlQueries.Count == 0, "date format on text column rejected before database");
    stage = "batch role and organization display";
    sqlQueries.Clear();
    using (var output = await service.ExportAsync(new() { Filters = new() { SortBy = "account" },
        Layout = new() { Columns = [Leaf("account", "账号"), Leaf("role", "角色"), Leaf("org", "组织")] } }))
    using (var document = SpreadsheetDocument.Open(output, false))
    {
        var rows = document.WorkbookPart!.WorksheetParts.Single().Worksheet!.GetFirstChild<SheetData>()!.Elements<Row>().Skip(1).ToList();
        var first = rows[0].Elements<Cell>().ToList();
        Check(first[1].InnerText == "Role A / Role B" && first[2].InnerText == "Org A / Org B", "multiple role and organization names sorted and joined");
        Check(rows.Skip(1).All(row => row.Elements<Cell>().Skip(1).All(cell => cell.InnerText == "")), "missing references leave empty cells without dropping users");
        Check(sqlQueries.Count == 3 && !sqlQueries.Any(sql => sql.Contains("COUNT(", StringComparison.OrdinalIgnoreCase)), "reference display uses two batch queries without N plus one");
    }
    sqlQueries.Clear();
    using (var onlyRole = await service.ExportAsync(new() { Layout = new() { Columns = [Leaf("role", "角色")] } }))
        Check(sqlQueries.Count == 2 && !sqlQueries.Any(sql => sql.Contains("sys_organization", StringComparison.OrdinalIgnoreCase)), "unselected organization column needs no organization query");
    stage = "bounded query";
    sqlQueries.Clear();
    await ExportAccountsAsync(new());
    Check(sqlQueries.Count == 1 && !sqlQueries.Any(sql => sql.Contains("COUNT(", StringComparison.OrdinalIgnoreCase)), "export uses one projected query without COUNT");
    Check(sqlQueries[0].Contains("5001", StringComparison.Ordinal) && sqlQueries[0].Contains("LIMIT", StringComparison.OrdinalIgnoreCase), "export query limits to 5001 rather than a page");
    Check(!sqlQueries[0].Contains("password_hash", StringComparison.OrdinalIgnoreCase) && !sqlQueries[0].Contains("refresh_token", StringComparison.OrdinalIgnoreCase), "database projection excludes credentials");
    foreach (var field in new[] { "id", "passwordHash", "token", "roleNames" })
    {
        sqlQueries.Clear();
        Check(await RejectedAsync(new() { Layout = new() { Columns = [Leaf(field, "不允许的字段")] } }) && sqlQueries.Count == 0, "unknown export column rejected before database: " + field);
    }
    sqlQueries.Clear();
    Check(await RejectedAsync(Input(new() { State = 3 })) && sqlQueries.Count == 0, "invalid state rejected before database");
    Check(await RejectedAsync(Input(new() { SortBy = "passwordHash" })) && sqlQueries.Count == 0, "unknown sort rejected before database");
    Check(await RejectedAsync(Input(new() { Keyword = new string('x', 201) })) && sqlQueries.Count == 0, "oversized keyword rejected before database");
    stage = "controller authorization fixture (not HTTP)";
    var permissionService = new UserPermissionService(db);
    UserController Controller(ClaimsPrincipal principal) => new(listService, permissionService)
    {
        ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = principal } }
    };
    ClaimsPrincipal UserPrincipal(Guid? id) => new(new ClaimsIdentity(
        id.HasValue ? [new Claim("Uid", id.Value.ToString())] : [], "fixture"));
    bool IsError(IActionResult result, int status, int code) => result is ObjectResult objectResult
        && objectResult.StatusCode == status && objectResult.Value is ApiResponse<object?> response
        && !response.Success && response.Code == code;
    sqlQueries.Clear();
    var anonymousResult = await Controller(new(new ClaimsIdentity())).ExportAsync(Input(new()), default);
    Check(IsError(anonymousResult, 401, ApiResponseCodes.Unauthorized) && sqlQueries.Count == 0, "controller anonymous fixture returns 401 envelope before database (not HTTP)");
    var missingUid = await Controller(UserPrincipal(null)).ExportAsync(Input(new()), default);
    Check(IsError(missingUid, 401, ApiResponseCodes.Unauthorized) && sqlQueries.Count == 0, "controller missing Uid returns 401 envelope (not HTTP)");
    var authorizedController = Controller(UserPrincipal(users[0].Id));
    await db.Insertable(new SRolePerm { RoleId = roles[0].Id, PermCode = "system.user", CreatedAt = at }).ExecuteCommandAsync();
    sqlQueries.Clear();
    var parentPermissionResult = await authorizedController.ExportAsync(Input(new()), default);
    Check(IsError(parentPermissionResult, 403, ApiResponseCodes.Forbidden), "controller parent user permission cannot grant export (not HTTP)");
    Check(!sqlQueries.Any(sql => sql.Contains("sys_user_info", StringComparison.OrdinalIgnoreCase)), "controller denied permission never queries export rows (not HTTP)");
    Check(!await permissionService.HasAdministratorUserAsync(), "permission fixture has no administrator without bootstrap export bypass");
    var anonymousSchema = await Controller(new(new ClaimsIdentity())).GetExportSchemaAsync();
    Check(IsError(anonymousSchema, 401, ApiResponseCodes.Unauthorized), "schema anonymous fixture returns 401 envelope (not HTTP)");
    sqlQueries.Clear();
    var deniedSchema = await authorizedController.GetExportSchemaAsync();
    Check(IsError(deniedSchema, 403, ApiResponseCodes.Forbidden)
        && !sqlQueries.Any(sql => sql.Contains("sys_user_info", StringComparison.OrdinalIgnoreCase)), "schema requires independent export permission (not HTTP)");
    await db.Insertable(new SRolePerm { RoleId = roles[0].Id, PermCode = "system.user.export", CreatedAt = at }).ExecuteCommandAsync();
    var schemaResult = await authorizedController.GetExportSchemaAsync();
    Check(schemaResult is OkObjectResult { Value: ApiResponse<IReadOnlyList<ExportColumnInfoDto>> { Success: true } },
        "schema export authorization yields typed envelope (not HTTP)");
    var exportSchema = ((ApiResponse<IReadOnlyList<ExportColumnInfoDto>>)((OkObjectResult)schemaResult).Value!).Data!;
    Check(exportSchema.Select(column => column.ColumnId).Order().SequenceEqual(
        new[] { "account", "loginName", "name", "state", "lastLoginAt", "remark", "role", "org" }.Order()), "schema exposes exactly eight business columns without identifiers or credentials");
    var dateSchema = exportSchema.Single(column => column.ColumnId == "lastLoginAt");
    Check(dateSchema.Kind == "dateTime" && dateSchema.FormatIds.Order().SequenceEqual(
        new[] { "dateTimeMinute", "dateTimeSecond", "date" }.Order()), "schema declares supported date format identifiers");
    Check(exportSchema.Where(column => column.ColumnId != "lastLoginAt").All(column => column.Kind == "text" && column.FormatIds.Count == 0),
        "schema state and role aliases expose text rather than identifiers or raw numbers");
    var unknownFilterRejected = false;
    try
    {
        JsonSerializer.Deserialize<ExportRequest<UserListInput>>("""{"filters":{"keyword":"fixture","unsafeSql":"anything"},"layout":{"columns":[]}}""",
            new JsonSerializerOptions(JsonSerializerDefaults.Web));
    }
    catch (JsonException) { unknownFilterRejected = true; }
    Check(unknownFilterRejected, "generic request rejects unknown filter JSON members");
    Check(ExcelExportService.MaxRows == 5000, "shared export service owns synchronous row bound");
    var fileResult = await authorizedController.ExportAsync(Input(new()), default);
    Check(fileResult is FileStreamResult { ContentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }, "controller explicit export permission yields xlsx file result (not HTTP)");
    if (fileResult is FileStreamResult file)
    {
        using (file.FileStream)
        using (var workbook = SpreadsheetDocument.Open(file.FileStream, false))
            Check(workbook.WorkbookPart!.WorksheetParts.Single().Worksheet!.GetFirstChild<SheetData>()!.Elements<Row>().Count() == 7,
                "controller file stream contains matched users (not HTTP)");
    }
    Check(authorizedController.Response.Headers.CacheControl == "no-store", "controller file response prevents caching (not HTTP)");
    var invalidLayoutResult = await authorizedController.ExportAsync(new() { Layout = new() { Columns = [Leaf("id", "内部字段")] } }, default);
    Check(IsError(invalidLayoutResult, 400, ApiResponseCodes.InvalidArgument), "controller invalid layout returns 400 envelope (not HTTP)");
    await db.Updateable<SRole>().SetColumns(role => new SRole { Enabled = false }).Where(role => role.Id == roles[0].Id).ExecuteCommandAsync();
    sqlQueries.Clear();
    var disabledRoleResult = await authorizedController.ExportAsync(Input(new()), default);
    Check(IsError(disabledRoleResult, 403, ApiResponseCodes.Forbidden)
        && !sqlQueries.Any(sql => sql.Contains("sys_user_info", StringComparison.OrdinalIgnoreCase)), "disabled role cannot export despite permission mapping (not HTTP)");
    await db.Updateable<SRole>().SetColumns(role => new SRole { Enabled = true }).Where(role => role.Id == roles[0].Id).ExecuteCommandAsync();
    stage = "bulk fixture";
    var bulk = Enumerable.Range(0, 5001).Select(index => new SUser {
        Id = IdGenerator.New(), Account = "volume-" + index.ToString("D5"), LoginName = "volume-login-" + index,
        PasswordHash = "FIXTURE_HASH", State = 1, CreatedAt = at
    }).ToList();
    await db.Insertable(bulk).ExecuteCommandAsync();
    sqlQueries.Clear();
    Check(await RejectedAsync(Input(new() { Keyword = "volume-" })), "5001 matching rows rejected without silent truncation");
    Check(sqlQueries.Count == 1 && sqlQueries[0].Contains("5001") && !sqlQueries[0].Contains("COUNT(", StringComparison.OrdinalIgnoreCase), "overflow detected by bounded read without count");
    using (var exact = await service.ExportAsync(Input(new() { Keyword = "000001" })))
    {
        Check(exact.Length > 0, "filtered small export succeeds in a larger table");
    }
    var overflowResult = await authorizedController.ExportAsync(Input(new() { Keyword = "volume-" }), default);
    Check(IsError(overflowResult, 400, ApiResponseCodes.InvalidArgument), "controller over 5000 matches returns 400 envelope (not HTTP)");
    await db.Deleteable<SUser>().Where(user => user.Id == bulk[0].Id).ExecuteCommandAsync();
    sqlQueries.Clear();
    var exactAccounts = await ExportAccountsAsync(new() { Keyword = "volume-" });
    Check(exactAccounts.Count == 5000 && exactAccounts.Distinct().Count() == 5000, "exact 5000 rows succeed without duplicates");
    Check(sqlQueries.Count == 1 && !sqlQueries[0].Contains("COUNT(", StringComparison.OrdinalIgnoreCase), "maximum successful export remains bounded without count");
    stage = "deactivated status";
    await db.Updateable<SUser>().SetColumns(user => user.State == 2).Where(user => user.Id == users[0].Id).ExecuteCommandAsync();
    var deactivatedAccounts = await ExportAccountsAsync(new() { State = 2 });
    Check(deactivatedAccounts.Count == 1 && deactivatedAccounts.SequenceEqual(await ListAccountsAsync(new() { State = 2 })),
        "deactivated filter agrees between list and export");
    using (var deactivatedStream = await service.ExportAsync(new() {
        Filters = new() { State = 2 }, Layout = new() { Columns = [Leaf("state", "状态")] } }))
    using (var workbook = SpreadsheetDocument.Open(deactivatedStream, false))
        Check(workbook.WorkbookPart!.WorksheetParts.Single().Worksheet!.GetFirstChild<SheetData>()!.Elements<Row>().Skip(1)
            .Single().Elements<Cell>().Single().InnerText == "已注销", "deactivated state exports business label");
    var filterValidation = new List<System.ComponentModel.DataAnnotations.ValidationResult>();
    var deactivatedFilter = new UserListInput { State = 2 };
    Check(System.ComponentModel.DataAnnotations.Validator.TryValidateObject(deactivatedFilter,
        new System.ComponentModel.DataAnnotations.ValidationContext(deactivatedFilter), filterValidation, true),
        "HTTP DTO validation accepts deactivated query state");
    stage = "import preflight";
    sqlQueries.Clear();
    var preview = await service.ValidateImportRowsAsync([
        new(" import-new ", " import-login ", " 姓名 ", " 保留备注\n "),
        new("000001", "unique-login"), new("unique-account", "fixture-login-1"),
        new(" repeated ", "duplicate-login"), new("repeated", "duplicate-login"),
        new(" ", "", new string('名', 101), new string('字', 501)),
        new(new string('a', 65), new string('b', 65))]);
    Check(preview.TotalCount == 7 && preview.ValidCount == 1, "import count uses erroneous rows rather than number of errors");
    Check(preview.Rows[0] == new UserImportRow("import-new", "import-login", "姓名", " 保留备注\n "),
        "import trims identifiers and names while preserving multiline remark");
    Check(preview.Errors.Any(error => error.RowNumber == 3 && error.Field == "account" && error.Code == "alreadyExists"),
        "deactivated existing account also blocks create-only import");
    Check(preview.Errors.Any(error => error.RowNumber == 4 && error.Field == "loginName" && error.Code == "alreadyExists"),
        "existing login name blocks import independently of account");
    Check(preview.Errors.Count(error => error.Code == "duplicateInFile") == 4,
        "all duplicate occurrences flagged after trimming");
    Check(preview.Errors.Count(error => error.Code == "required") == 2 && preview.Errors.Count(error => error.Code == "tooLong") == 4,
        "import required fields and schema lengths enforced with Excel row numbers");
    Check(sqlQueries.Count == 1 && !sqlQueries[0].Contains("password_hash", StringComparison.OrdinalIgnoreCase),
        "preflight performs one projected lookup without credentials");
    Check(!sqlQueries.Any(sql => sql.Contains("INSERT", StringComparison.OrdinalIgnoreCase)
        || sql.Contains("UPDATE", StringComparison.OrdinalIgnoreCase) || sql.Contains("DELETE", StringComparison.OrdinalIgnoreCase)),
        "preflight never mutates business data");
    sqlQueries.Clear();
    var invalidOnly = await service.ValidateImportRowsAsync([new(null, null)]);
    Check(invalidOnly.ValidCount == 0 && sqlQueries.Count == 0, "empty identifiers need no database lookup");
    foreach (var count in new[] { 0, 5001 })
    {
        var rejected = false;
        try { await service.ValidateImportRowsAsync(Enumerable.Repeat(new UserImportRow("a", "b"), count).ToList()); }
        catch (UserFriendlyException) { rejected = true; }
        Check(rejected && sqlQueries.Count == 0, $"import row count {count} rejected before database");
    }
    var maximum = await service.ValidateImportRowsAsync(Enumerable.Range(0, 5000)
        .Select(index => new UserImportRow($"import-max-{index}", $"import-max-login-{index}")).ToList());
    Check(maximum.ValidCount == 5000 && maximum.Errors.Count == 0 && sqlQueries.Count == 1,
        "5000-row preflight remains one database lookup");
    using (var importFile = new MemoryStream())
    {
        using (var document = SpreadsheetDocument.Create(importFile, DocumentFormat.OpenXml.SpreadsheetDocumentType.Workbook, true))
        {
            var book = document.AddWorkbookPart(); book.Workbook = new Workbook();
            var sheet = book.AddNewPart<WorksheetPart>();
            Cell TextCell(string reference, string text) => new() { CellReference = reference, DataType = CellValues.InlineString,
                InlineString = new InlineString(new Text(text)) };
            sheet.Worksheet = new Worksheet(new SheetData(
                new Row(TextCell("A1", "账号"), TextCell("B1", "登录名"), TextCell("C1", "姓名"), TextCell("D1", "备注")) { RowIndex = 1 },
                new Row { RowIndex = 2 },
                new Row(TextCell("A7", "000001"), TextCell("B7", "import-file-login")) { RowIndex = 7 }));
            book.Workbook.Append(new Sheets(new Sheet { Id = book.GetIdOfPart(sheet), SheetId = 1, Name = "导入" }));
            book.Workbook.Save(); sheet.Worksheet.Save();
        }
        importFile.Position = 0; sqlQueries.Clear();
        var filePreview = await service.ValidateImportFileAsync(importFile);
        Check(filePreview.TotalCount == 1 && filePreview.ValidCount == 0 && filePreview.Errors.Single().RowNumber == 7,
            "actual XLSX to database preflight preserves original error row after blanks");
        Check(sqlQueries.Count == 1 && filePreview.Rows.Single().RowNumber == 7,
            "file mapping reuses one projected business lookup");
    }
    sqlQueries.Clear();
    var invalidRowRejected = false;
    try { await service.ValidateImportRowsAsync([new("x", "y", RowNumber: 1)]); }
    catch (UserFriendlyException) { invalidRowRejected = true; }
    Check(invalidRowRejected && sqlQueries.Count == 0, "header row cannot be passed as import data");
    Console.WriteLine($"{checks} checks passed; isolated schema removed after this run; fixture peaks at 5007 users, no public tables changed.");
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

static ExportColumnDto Leaf(string id, string title) => new() { ColumnId = id, Title = title };
static ExportRequest<UserListInput> Input(UserListInput filter) => new() { Filters = filter,
    Layout = new() { Columns = [Leaf("account", "账号")] } };
static async Task ExecuteAsync(NpgsqlConnection connection, string sql)
{
    await using var command = new NpgsqlCommand(sql, connection);
    await command.ExecuteNonQueryAsync();
}
