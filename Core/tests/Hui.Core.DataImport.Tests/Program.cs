using System.IO.Compression;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;
using Hui.Core.DataExport;

var checks = 0;
void Check(bool valid, string title)
{
    if (!valid) throw new InvalidOperationException(title);
    Console.WriteLine("PASS " + title);
    checks++;
}
string[] headers = ["账号", "登录名", "姓名", "备注"];
Cell Text(string reference, string value) => new() { CellReference = reference, DataType = CellValues.InlineString,
    InlineString = new InlineString(new Text(value) { Space = SpaceProcessingModeValues.Preserve }) };
MemoryStream File(Action<WorkbookPart, WorksheetPart, SheetData>? edit = null)
{
    var stream = new MemoryStream();
    using (var document = SpreadsheetDocument.Create(stream, SpreadsheetDocumentType.Workbook, true))
    {
        var book = document.AddWorkbookPart();
        book.Workbook = new Workbook();
        var sheet = book.AddNewPart<WorksheetPart>();
        var data = new SheetData();
        sheet.Worksheet = new Worksheet(data);
        book.Workbook.Append(new Sheets(new Sheet { Id = book.GetIdOfPart(sheet), SheetId = 1, Name = "导入" }));
        data.Append(new Row(headers.Select((title, index) => Text($"{(char)('A' + index)}1", title))) { RowIndex = 1 });
        data.Append(new Row(Text("A2", "000001"), Text("B2", " user "), Text("D2", " 备注\n ")) { RowIndex = 2 });
        edit?.Invoke(book, sheet, data);
        book.Workbook.Save();
        sheet.Worksheet.Save();
    }
    stream.Position = 0;
    return stream;
}
async Task Reject(Action<WorkbookPart, WorksheetPart, SheetData> edit, string title)
{
    using var file = File(edit);
    var rejected = false;
    try { await ExcelImportReader.ReadAsync(file, headers); }
    catch (ImportValidationException) { rejected = true; }
    Check(rejected, title);
}
using (var file = File())
{
    var rows = await ExcelImportReader.ReadAsync(file, headers);
    Check(rows.Count == 1 && rows[0].RowNumber == 2 && rows[0].Values[0] == "000001", "text account retains leading zeros");
    Check(rows[0].Values[2] == null && rows[0].Values[3] == " 备注\n ", "missing cell and multiline whitespace retained");
    Check(file.CanRead, "reader leaves caller stream open");
}
using (var file = File((book, sheet, data) => {
    data.Append(new Row { RowIndex = 3 });
    data.Append(new Row(Text("A8", "other"), Text("B8", "other-login")) { RowIndex = 8 });
}))
{
    var rows = await ExcelImportReader.ReadAsync(file, headers);
    Check(rows.Select(row => row.RowNumber).SequenceEqual(new[] { 2, 8 }), "blank rows skipped without losing original row numbers");
}
using (var file = File((book, sheet, data) => {
    var shared = book.AddNewPart<SharedStringTablePart>();
    shared.SharedStringTable = new SharedStringTable(new SharedStringItem(new Text("000002")));
    var cell = data.Elements<Row>().Last().Elements<Cell>().First();
    cell.InlineString = null; cell.DataType = CellValues.SharedString; cell.CellValue = new CellValue("0");
}))
    Check((await ExcelImportReader.ReadAsync(file, headers))[0].Values[0] == "000002", "shared string decoded");
await Reject((book, sheet, data) => data.Elements<Row>().Last().Elements<Cell>().First().CellFormula = new CellFormula("1+1"), "formula rejected even with cached text");
await Reject((book, sheet, data) => { var cell = data.Elements<Row>().Last().Elements<Cell>().First(); cell.InlineString = null; cell.DataType = CellValues.Number; cell.CellValue = new CellValue("1"); }, "numeric account rejected");
await Reject((book, sheet, data) => data.Elements<Row>().First().Elements<Cell>().First().InlineString = new InlineString(new Text("错误表头")), "wrong header rejected");
await Reject((book, sheet, data) => data.Elements<Row>().Last().Append(Text("E2", "extra")), "extra column rejected");
await Reject((book, sheet, data) => data.Elements<Row>().Last().Append(Text("A2", "duplicate")), "duplicate column rejected");
await Reject((book, sheet, data) => data.Elements<Row>().Last().Elements<Cell>().First().CellReference = "A3", "cell row mismatch rejected");
await Reject((book, sheet, data) => data.Elements<Row>().Last().RowIndex = 1, "duplicate row rejected");
await Reject((book, sheet, data) => data.Elements<Row>().Last().Elements<Cell>().First().InlineString = new InlineString(new Text(new string('a', 4097))), "oversized cell rejected");
await Reject((book, sheet, data) => data.Elements<Row>().Last().Remove(), "header only rejected");
await Reject((book, sheet, data) => sheet.Worksheet.Append(new MergeCells(new MergeCell { Reference = "A2:B2" })), "merged cells rejected");
await Reject((book, sheet, data) => book.Workbook!.Sheets!.Elements<Sheet>().First().State = SheetStateValues.Hidden, "hidden worksheet rejected");
await Reject((book, sheet, data) => { var other = book.AddNewPart<WorksheetPart>(); other.Worksheet = new Worksheet(new SheetData()); book.Workbook!.Sheets!.Append(new Sheet { Id = book.GetIdOfPart(other), SheetId = 2, Name = "其他" }); }, "multiple sheets rejected");
await Reject((book, sheet, data) => sheet.AddHyperlinkRelationship(new Uri("https://example.invalid"), true), "external relationship rejected");
await Reject((book, sheet, data) => { var cell = data.Elements<Row>().Last().Elements<Cell>().First(); cell.InlineString = null; cell.DataType = CellValues.SharedString; cell.CellValue = new CellValue("99"); }, "invalid shared string rejected");
await Reject((book, sheet, data) => { for (var index = 3; index <= 5002; index++) data.Append(new Row(Text($"A{index}", "user")) { RowIndex = (uint)index }); }, "5001 data rows rejected");
using (var file = File((book, sheet, data) => { for (var index = 3; index <= 5001; index++) data.Append(new Row(Text($"A{index}", "user")) { RowIndex = (uint)index }); }))
    Check((await ExcelImportReader.ReadAsync(file, headers)).Count == 5000, "5000 data rows accepted");
foreach (var kind in new[] { "broken", "compressedSize", "expandedSize", "macro" })
{
    using var file = new MemoryStream();
    if (kind == "broken") file.Write([1, 2, 3]);
    else if (kind == "compressedSize") file.SetLength(ExcelImportReader.MaxFileBytes + 1L);
    else
    {
        using var zip = new ZipArchive(file, ZipArchiveMode.Create, true);
        using var entry = zip.CreateEntry(kind == "macro" ? "xl/vbaProject.bin" : "huge.xml").Open();
        if (kind == "macro") entry.WriteByte(1);
        else { var bytes = new byte[1024 * 1024]; for (var index = 0; index < 33; index++) entry.Write(bytes); }
    }
    file.Position = 0;
    var rejected = false;
    try { await ExcelImportReader.ReadAsync(file, headers); }
    catch (ImportValidationException) { rejected = true; }
    Check(rejected, kind + " file rejected");
}
using (var file = File())
{
    using var cancelled = new CancellationTokenSource(); cancelled.Cancel();
    var rejected = false;
    try { await ExcelImportReader.ReadAsync(file, headers, cancelled.Token); }
    catch (OperationCanceledException) { rejected = true; }
    Check(rejected, "cancellation propagated");
}
Console.WriteLine($"PASS {checks} import reader checks.");
