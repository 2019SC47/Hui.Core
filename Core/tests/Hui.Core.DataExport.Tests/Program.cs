using System.Collections;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;
using DocumentFormat.OpenXml.Validation;
using Hui.Core.DataExport;

var checks = 0;
void Check(bool condition, string name)
{
    if (!condition) throw new InvalidOperationException(name);
    checks++;
    Console.WriteLine($"PASS {name}");
}

void Throws<TException>(Action action, string name) where TException : Exception
{
    try { action(); }
    catch (TException) { Check(true, name); return; }
    throw new InvalidOperationException("Expected rejection: " + name);
}

var writer = new ExcelExportWriter();
var definitions = new ExportColumnDefinition<SampleUser>[]
{
    new() { Id = "account", Kind = ExportCellKind.Text, Value = x => x.Account },
    new() { Id = "name", Kind = ExportCellKind.Text, Value = x => x.Name },
    new() { Id = "state", Kind = ExportCellKind.Text, Value = x => x.Enabled ? "启用" : "停用" },
    new() { Id = "lastLoginAt", Kind = ExportCellKind.DateTime, Value = x => x.LastLoginAt },
    new() { Id = "remark", Kind = ExportCellKind.Text, Value = x => x.Remark },
    new() { Id = "balance", Kind = ExportCellKind.Number, Value = x => x.Balance, NumberFormat = "0.00" }
};
ExportColumnDto Leaf(string id, string title, double? width = null) => new() { ColumnId = id, Title = title, Width = width };
var layout = new ExportLayoutDto
{
    TimeZone = "Asia/Hong_Kong",
    Columns =
    [
        Leaf("name", "姓名", 120),
        new() { Title = "账号信息", Children = [Leaf("account", "账号", 140), Leaf("state", "状态", 80)] },
        new() { Title = "使用信息", Children = [Leaf("lastLoginAt", "最后登录", 180), Leaf("balance", "金额", 100)] },
        Leaf("remark", "备注", 360)
    ]
};
var users = new SinglePassRows<SampleUser>(
[
    new("000012", "用户甲", true, new DateTime(2026, 10, 5, 1, 30, 0, DateTimeKind.Utc), "=SUM(A1:A2)\n备注全文，含换行。", 12.30m),
    new("000013", "用户乙", false, null, "+1+1", 0m),
    new("000014", " 用户丙 ", true, new DateTime(2026, 10, 5, 1, 30, 0, DateTimeKind.Unspecified), "@SUM(A1:A2)", -99.25m)
]);
using var stream = new MemoryStream();
writer.Write(stream, layout, definitions, users, "用户管理样例");
Check(stream.CanRead && stream.CanWrite, "writer leaves caller stream open");
Check(users.Enumerations == 1, "data source enumerated once");
stream.Position = 0;
using (var document = SpreadsheetDocument.Open(stream, false))
{
    var errors = new OpenXmlValidator().Validate(document).ToArray();
    Check(errors.Length == 0, "OpenXmlValidator validates workbook: " + string.Join(";", errors.Select(x => x.Description)));
    var workbook = document.WorkbookPart!;
    var worksheet = workbook.WorksheetParts.Single().Worksheet!;
    var sheetRows = worksheet.GetFirstChild<SheetData>()!.Elements<Row>().ToArray();
    var cells = worksheet.Descendants<Cell>().ToDictionary(x => x.CellReference!.Value!);
    var merges = worksheet.Descendants<MergeCell>().Select(x => x.Reference!.Value!).ToHashSet();
    Check(merges.SetEquals(["A1:A2", "B1:C1", "D1:E1", "F1:F2"]), "mixed depth header merges preserve tree geometry");
    Check(cells["A1"].InnerText == "姓名" && cells["B2"].InnerText == "账号" && cells["E2"].InnerText == "金额", "visible column order and grouped headings");
    Check(cells["A3"].InnerText == "用户甲" && cells["B3"].InnerText == "000012" && cells["C3"].InnerText == "启用", "server display definitions and leading zeros");
    Check(cells["B3"].DataType!.Value == CellValues.InlineString, "account stays text");
    Check(cells["F3"].InnerText.Contains("\n备注全文") && cells["F3"].DataType!.Value == CellValues.InlineString,
        "full remark and newline preserved as text");
    Check(!worksheet.Descendants<CellFormula>().Any() && cells["F3"].InnerText.StartsWith('=')
        && cells["F4"].InnerText.StartsWith('+') && cells["F5"].InnerText.StartsWith('@'), "formula-like inputs cannot execute");
    Check(cells["A5"].InlineString!.Text!.Space!.Value == DocumentFormat.OpenXml.SpaceProcessingModeValues.Preserve,
        "text whitespace preserved");
    Check(cells["D3"].DataType!.Value == CellValues.Number
        && DateTime.FromOADate(double.Parse(cells["D3"].CellValue!.Text, CultureInfo.InvariantCulture)) == new DateTime(2026, 10, 5, 9, 30, 0),
        "UTC date converts to selected time zone as Excel number");
    Check(cells["D5"].CellValue!.Text == cells["D3"].CellValue!.Text, "unspecified date follows project UTC convention");
    Check(cells["D4"].CellValue is null && cells["D4"].InlineString is null, "null date stays blank");
    Check(cells["E3"].DataType!.Value == CellValues.Number && decimal.Parse(cells["E3"].CellValue!.Text, CultureInfo.InvariantCulture) == 12.30m,
        "money uses Excel numeric cell");
    var styles = workbook.WorkbookStylesPart!.Stylesheet!;
    var formats = styles.NumberingFormats!.Elements<NumberingFormat>().ToDictionary(x => x.NumberFormatId!.Value, x => x.FormatCode!.Value);
    var cellFormats = styles.CellFormats!.Elements<CellFormat>().ToArray();
    Check(formats[cellFormats[(int)cells["E3"].StyleIndex!.Value].NumberFormatId!.Value] == "0.00", "server-owned money precision");
    Check(formats[cellFormats[(int)cells["D3"].StyleIndex!.Value].NumberFormatId!.Value] == "yyyy-mm-dd hh:mm", "standard minute date format");
    var pane = worksheet.Descendants<Pane>().Single();
    Check(pane.State!.Value == PaneStateValues.Frozen && pane.VerticalSplit!.Value == 2 && pane.TopLeftCell!.Value == "A3", "all heading rows frozen");
    var columns = worksheet.GetFirstChild<Columns>()!.Elements<Column>().ToArray();
    Check(columns.Length == 6 && columns[0].Width!.Value == Math.Round((120D - 5) / 7, 2)
        && columns[^1].Width!.Value == Math.Round((360D - 5) / 7, 2), "bounded pixel widths converted to Excel widths");
    Check(sheetRows.Length == 5 && workbook.SharedStringTablePart is null, "streamed inline strings require no global shared string table");
}

void Reject(ExportLayoutDto invalid, string name)
{
    try { writer.Validate(invalid, definitions); }
    catch (ExportValidationException) { Check(true, name); return; }
    throw new InvalidOperationException("Expected rejection: " + name);
}
ExportLayoutDto Layout(params ExportColumnDto[] columns) => new() { Columns = [.. columns] };
Reject(new() { Columns = [] }, "reject no visible columns");
Reject(Layout(Leaf("id", "内部ID")), "reject unknown or sensitive unregistered field");
Reject(Layout(Leaf("account", "账号"), Leaf("account", "账号2")), "reject duplicate leaves");
Reject(Layout(new ExportColumnDto { Title = "缺少列身份" }), "reject leaf without column ID");
Reject(Layout(new ExportColumnDto { ColumnId = "account", Children = [Leaf("name", "姓名")] }), "reject leaf identity on group");
Reject(new() { SchemaVersion = 2, Columns = [Leaf("account", "账号")] }, "reject incompatible schema version");
Reject(new() { TimeZone = "not-a-timezone", Columns = [Leaf("account", "账号")] }, "reject invalid time zone");
Reject(new() { TimeZone = null!, Columns = [Leaf("account", "账号")] }, "reject null time zone");
Reject(null!, "reject null layout");
Reject(new() { Columns = null! }, "reject null columns");
Reject(Layout(new ExportColumnDto { ColumnId = "account", Children = null! }), "reject null children");
Reject(Layout(Leaf("account", "<b>账号</b>")), "reject HTML headings");
Reject(Layout(Leaf("account", new string('a', 101))), "reject oversized headings");
Reject(Layout(Leaf("account", "账号", 39)), "reject too narrow width");
Reject(Layout(Leaf("account", "账号", 601)), "reject too wide width");
Reject(Layout(Leaf("account", "账号", double.NaN)), "reject NaN width");
var deepNode = Leaf("account", "账号");
for (var depth = 0; depth < 6; depth++) deepNode = new() { Title = "层级", Children = [deepNode] };
Reject(Layout(deepNode), "reject seven header levels");
var manyDefinitions = Enumerable.Range(0, 65).Select(index => new ExportColumnDefinition<SampleUser>
    { Id = $"field{index}", Kind = ExportCellKind.Text, Value = _ => "" }).ToArray();
Throws<ExportValidationException>(() => writer.Validate(new() { Columns = manyDefinitions.Select(x => Leaf(x.Id, x.Id)).ToList() }, manyDefinitions),
    "reject more than 64 leaves");
var nodeLimitLayout = new ExportLayoutDto
{
    Columns = manyDefinitions.Take(43).Select(x => new ExportColumnDto { Title = "外层", Children =
        [new() { Title = "内层", Children = [Leaf(x.Id, x.Id)] }] }).ToList()
};
Throws<ExportValidationException>(() => writer.Validate(nodeLimitLayout, manyDefinitions), "reject more than 128 header nodes");
Reject(Layout(new ExportColumnDto { ColumnId = "lastLoginAt", FormatId = "not-registered" }), "reject arbitrary date format ID");
Reject(Layout(new ExportColumnDto { ColumnId = "account", FormatId = "dateTimeSecond" }), "reject date format on text");
Reject(Layout(new ExportColumnDto { ColumnId = "balance", FormatId = "0.000" }), "reject client money format override");
Reject(Layout(new ExportColumnDto { Title = "分组", FormatId = "date", Children = [Leaf("lastLoginAt", "最后登录")] }), "reject format on group");

using (var dateOutput = new MemoryStream())
{
    writer.Write(dateOutput, Layout(new ExportColumnDto { ColumnId = "lastLoginAt", Title = "最后登录", FormatId = "dateTimeSecond" }), definitions,
        [new SampleUser("000015", "秒级测试", true, new DateTime(2026, 10, 5, 1, 30, 45, DateTimeKind.Utc), "", 0)], "日期测试");
    dateOutput.Position = 0;
    using var document = SpreadsheetDocument.Open(dateOutput, false);
    var cells = document.WorkbookPart!.WorksheetParts.Single().Worksheet!.Descendants<Cell>().ToArray();
    var formats = document.WorkbookPart.WorkbookStylesPart!.Stylesheet!.NumberingFormats!.Elements<NumberingFormat>();
    Check(formats.Single().FormatCode!.Value == "yyyy-mm-dd hh:mm:ss"
        && DateTime.FromOADate(double.Parse(cells[1].CellValue!.Text, CultureInfo.InvariantCulture)).Second == 45, "controlled seconds format preserves seconds");
    Check(!new OpenXmlValidator().Validate(document).Any(), "seconds format workbook validates");
}
using (var dateOutput = new MemoryStream())
{
    writer.Write(dateOutput, Layout(new ExportColumnDto { ColumnId = "lastLoginAt", FormatId = "date" }), definitions,
        [new SampleUser("000015", "日期测试", true, new DateTime(1900, 1, 1, 0, 0, 0, DateTimeKind.Utc), "", 0)], "日期测试");
    dateOutput.Position = 0;
    using var document = SpreadsheetDocument.Open(dateOutput, false);
    Check(document.WorkbookPart!.WorksheetParts.Single().Worksheet!.Descendants<Cell>().Last().CellValue!.Text == "1", "Excel 1900 early dates handle OA difference");
    Check(document.WorkbookPart.WorkbookStylesPart!.Stylesheet!.NumberingFormats!.Elements<NumberingFormat>().Single().FormatCode!.Value == "yyyy-mm-dd",
        "controlled date-only format");
}
using (var nestedOutput = new MemoryStream())
{
    var nestedLayout = Layout(Leaf("account", "账号"), new ExportColumnDto { Title = "资料", Children =
        [Leaf("name", "姓名"), new() { Title = "更多", Children = [Leaf("state", "状态"), Leaf("remark", "备注")] }] });
    writer.Write(nestedOutput, nestedLayout, definitions, Array.Empty<SampleUser>(), "三层空结果");
    nestedOutput.Position = 0;
    using var document = SpreadsheetDocument.Open(nestedOutput, false);
    var worksheet = document.WorkbookPart!.WorksheetParts.Single().Worksheet!;
    Check(worksheet.Descendants<MergeCell>().Select(x => x.Reference!.Value).ToHashSet().SetEquals(["A1:A3", "B1:D1", "B2:B3", "C2:D2"]),
        "three-level mixed headers merge horizontal and vertical spans");
    Check(worksheet.Descendants<Row>().Count() == 3 && !new OpenXmlValidator().Validate(document).Any(), "empty result still exports valid full headers");
}

void RejectValue(string value, string name)
{
    using var output = new MemoryStream();
    try { writer.Write(output, Layout(Leaf("remark", "备注")), definitions,
        [new SampleUser("00001", "测试", false, null, value, 0)], "测试"); }
    catch (ExportValidationException) { Check(true, name); return; }
    throw new InvalidOperationException("Expected rejection: " + name);
}
RejectValue(new string('a', 32_768), "reject text exceeding Excel length without truncation");
RejectValue("bad\u0001character", "reject invalid XML characters without dropping content");
var jsonOptions = new JsonSerializerOptions(JsonSerializerDefaults.Web);
Throws<JsonException>(() => JsonSerializer.Deserialize<ExportLayoutDto>("{\"columns\":[],\"arbitrarySql\":\"select 1\"}", jsonOptions), "unknown layout properties rejected");
Throws<JsonException>(() => JsonSerializer.Deserialize<ExportColumnDto>("{\"columnId\":\"account\",\"numberFormat\":\"0.00\"}", jsonOptions), "client format codes rejected");
using (var canceled = new CancellationTokenSource())
{
    canceled.Cancel();
    Throws<OperationCanceledException>(() => { using var output = new MemoryStream(); writer.Write(output, layout, definitions, Array.Empty<SampleUser>(), "测试", canceled.Token); },
        "cancellation respected before file creation");
}

var discovered = ExportSchema.Create<AutomaticExportRow>();
var automaticRow = new AutomaticExportRow();
Check(discovered.Select(x => x.Id).ToHashSet().SetEquals(["account", "amount", "at", "enabled", "status", "org", "extraField"]),
    "registered DTO discovers scalar/new fields and list alias without manual columns");
Check(discovered.Single(x => x.Id == "amount").Kind == ExportCellKind.Number &&
    discovered.Single(x => x.Id == "amount").NumberFormat == "0.00" &&
    discovered.Single(x => x.Id == "at").Kind == ExportCellKind.DateTime, "automatic numeric/date kinds and amount format");
Check((string?)discovered.Single(x => x.Id == "enabled").Value(automaticRow) == "是" &&
    (string?)discovered.Single(x => x.Id == "status").Value(automaticRow) == "已确认", "automatic boolean and Display enum labels");
Check((string?)discovered.Single(x => x.Id == "org").Value(automaticRow) == "甲 / 乙", "automatic string list joins business names");
Check(ReferenceEquals(discovered, ExportSchema.Create<AutomaticExportRow>()), "per-type schema/getters cached");
Check((await Task.WhenAll(Enumerable.Range(0, 16).Select(_ => Task.Run(() => ExportSchema.Create<AutomaticExportRow>()))))
    .All(x => ReferenceEquals(discovered, x)), "concurrent schema discovery shares immutable cache");
var custom = ExportSchema.Create<AutomaticExportRow>(new ExportColumnDefinition<AutomaticExportRow>
    { Id = "enabled", Kind = ExportCellKind.Text, Value = x => x.Enabled == true ? "启用" : "停用" });
Check((string?)custom.Single(x => x.Id == "enabled").Value(automaticRow) == "启用" &&
    (string?)discovered.Single(x => x.Id == "enabled").Value(automaticRow) == "是", "business override does not mutate cached defaults");
Throws<ExportValidationException>(() => ExportSchema.Create<UnregisteredExportRow>(), "unregistered DTO/entity rejected");
Throws<ExportValidationException>(() => ExportSchema.Create<SensitiveExportRow>(), "sensitive property fails registration");
Throws<ExportValidationException>(() => ExportSchema.Create<AliasedSensitiveExportRow>(), "sensitive column alias fails registration");
Throws<ExportValidationException>(() => ExportSchema.Create<DuplicateExportRow>(), "duplicate automatic column IDs rejected");
Throws<ExportValidationException>(() => ExportSchema.Create<InvalidFormatExportRow>(), "non-numeric property format rejected");
Throws<ExportValidationException>(() => ExportSchema.Create<AutomaticExportRow>(new ExportColumnDefinition<AutomaticExportRow>
    { Id = "id", Kind = ExportCellKind.Text, Value = _ => "hidden" }), "override cannot restore excluded internal ID");
Throws<ExportValidationException>(() => ExportSchema.Create<AutomaticExportRow>(
    new ExportColumnDefinition<AutomaticExportRow> { Id = "enabled", Kind = ExportCellKind.Text, Value = _ => "a" },
    new ExportColumnDefinition<AutomaticExportRow> { Id = "enabled", Kind = ExportCellKind.Text, Value = _ => "b" }), "duplicate overrides rejected");
Throws<ExportValidationException>(() => discovered.Single(x => x.Id == "status").Value(new AutomaticExportRow { Status = (AutomaticStatus)99 }),
    "undefined enum data rejected rather than displaying raw numeric value");
using (var automaticOutput = new MemoryStream())
{
    writer.Write(automaticOutput, Layout(Leaf("org", "组织"), Leaf("amount", "金额"), Leaf("extraField", "新字段")),
        discovered, [automaticRow], "自动列");
    automaticOutput.Position = 0;
    using var document = SpreadsheetDocument.Open(automaticOutput, false);
    var exportedCells = document.WorkbookPart!.WorksheetParts.Single().Worksheet!.Descendants<Row>().Last().Elements<Cell>().ToList();
    Check(exportedCells[0].InnerText == "甲 / 乙" && exportedCells[1].DataType!.Value == CellValues.Number &&
        exportedCells[1].CellValue!.Text == "12.5" && exportedCells[2].InnerText == "无需登记", "automatic schema integrates with real XLSX writer");
    Check(!new OpenXmlValidator().Validate(document).Any(), "automatic columns workbook validates");
}

var executionLayout = Layout(Leaf("account", "账号"));
var releaseReaders = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
var bothReadersStarted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
var activeReaders = 0;
async Task<IReadOnlyList<AutomaticExportRow>> ReadHeldAsync(int limit, CancellationToken token)
{
    Check(limit == 5001, "shared executor requests bounded limit plus one");
    if (Interlocked.Increment(ref activeReaders) == 2) bothReadersStarted.SetResult();
    await releaseReaders.Task.WaitAsync(token);
    return [automaticRow];
}
var exportOne = ExcelExportService.ExportAsync(executionLayout, discovered, ReadHeldAsync, "共享执行");
var exportTwo = ExcelExportService.ExportAsync(executionLayout, discovered, ReadHeldAsync, "共享执行");
await bothReadersStarted.Task;
try
{
    try
    {
        using var rejected = await ExcelExportService.ExportAsync(executionLayout, discovered, ReadHeldAsync, "忙碌");
        throw new InvalidOperationException("Expected shared concurrency rejection");
    }
    catch (ExportBusyException) { Check(true, "shared executor rejects third concurrent export without invoking reader"); }
}
finally { releaseReaders.SetResult(); }
using var resultOne = await exportOne;
using var resultTwo = await exportTwo;
Check(activeReaders == 2 && resultOne.Position == 0 && resultTwo.Position == 0, "shared executor releases slots and rewinds file streams");
try
{
    using var tooMany = await ExcelExportService.ExportAsync(executionLayout, discovered,
        (_, _) => Task.FromResult<IReadOnlyList<AutomaticExportRow>>(Enumerable.Repeat(automaticRow, 5001).ToArray()), "超限");
    throw new InvalidOperationException("Expected bounded export rejection");
}
catch (ExportValidationException) { Check(true, "shared executor rejects overflow without writing a partial file"); }
var prepared = false;
using (var afterFailure = await ExcelExportService.ExportAsync(executionLayout, discovered,
    (_, _) => Task.FromResult<IReadOnlyList<AutomaticExportRow>>([automaticRow]), "批量补名",
    (rows, ids, _) => { prepared = rows.Count == 1 && ids.SetEquals(["account"]); return Task.CompletedTask; }))
    Check(prepared && afterFailure.Length > 0, "shared executor supports selected-column enrichment and recovers after failure");

var evidenceDirectory = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../evidence"));
Directory.CreateDirectory(evidenceDirectory);
var evidencePath = Path.Combine(evidenceDirectory, "20261005-users-visible-layout.xlsx");
File.WriteAllBytes(evidencePath, stream.ToArray());
File.WriteAllText(Path.Combine(evidenceDirectory, "20261005-checks.txt"), $"{checks} checks passed.\nGenerated synthetic users workbook, no real database access.\nOpenXmlValidator: zero errors.\n");
Console.WriteLine($"{checks} checks passed; example: {evidencePath}");

sealed record SampleUser(string Account, string Name, bool Enabled, DateTime? LastLoginAt, string Remark, decimal Balance);

[ExportModel]
sealed class AutomaticExportRow
{
    public long Id { get; set; } = 1;
    public Guid ReferenceId { get; set; } = Guid.NewGuid();
    public string Account { get; set; } = "000001";
    [ExportColumn(NumberFormat = "0.00")]
    public decimal? Amount { get; set; } = 12.5m;
    public DateTimeOffset? At { get; set; }
    public bool? Enabled { get; set; } = true;
    public AutomaticStatus Status { get; set; } = AutomaticStatus.Confirmed;
    [ExportColumn("org")]
    public List<string> OrgNames { get; set; } = ["甲", "乙"];
    public string ExtraField { get; set; } = "无需登记";
    [ExportIgnore]
    public string AccessToken { get; set; } = "synthetic";
    [JsonIgnore]
    public string InternalText { get; set; } = "hidden";
    public object Nested { get; set; } = new();
    public string this[int index] => index.ToString();
}
enum AutomaticStatus
{
    [System.ComponentModel.DataAnnotations.Display(Name = "已确认")]
    Confirmed
}
sealed class UnregisteredExportRow { public string Name { get; set; } = "unregistered"; }
[ExportModel]
sealed class SensitiveExportRow { public string PasswordHash { get; set; } = "synthetic"; }
[ExportModel]
sealed class AliasedSensitiveExportRow { [ExportColumn("accessToken")] public string Name { get; set; } = "synthetic"; }
[ExportModel]
sealed class DuplicateExportRow
{
    [ExportColumn("same")]
    public string A { get; set; } = "a";
    [ExportColumn("same")]
    public string B { get; set; } = "b";
}
[ExportModel]
sealed class InvalidFormatExportRow { [ExportColumn(NumberFormat = "0.00")] public string Name { get; set; } = "text"; }

sealed class SinglePassRows<T>(IReadOnlyList<T> rows) : IEnumerable<T>
{
    public int Enumerations { get; private set; }
    public IEnumerator<T> GetEnumerator()
    {
        if (++Enumerations != 1) throw new InvalidOperationException("Rows must only be enumerated once.");
        return rows.GetEnumerator();
    }
    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}
