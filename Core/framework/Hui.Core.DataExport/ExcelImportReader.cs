using System.Globalization;
using System.IO.Compression;
using System.Xml;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;

namespace Hui.Core.DataExport;

public sealed record ExcelImportRow(int RowNumber, IReadOnlyList<string?> Values);

public sealed class ImportValidationException(string message) : Exception(message);

public static class ExcelImportReader
{
    public const int MaxFileBytes = 8 * 1024 * 1024;
    public const int MaxExpandedBytes = 32 * 1024 * 1024;
    public const int MaxRows = 5000;

    public static async Task<IReadOnlyList<ExcelImportRow>> ReadAsync(Stream input,
        IReadOnlyList<string> headers, CancellationToken cancellationToken = default)
    {
        if (headers.Count is < 1 or > 16 || headers.Any(string.IsNullOrWhiteSpace)
            || headers.Distinct(StringComparer.Ordinal).Count() != headers.Count)
            throw new ImportValidationException("导入模板表头配置无效。");
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int count;
        while ((count = await input.ReadAsync(chunk, cancellationToken)) != 0)
        {
            if (buffer.Length + count > MaxFileBytes) throw new ImportValidationException("导入文件不能超过8MB。");
            buffer.Write(chunk, 0, count);
        }
        cancellationToken.ThrowIfCancellationRequested();
        try
        {
            buffer.Position = 0;
            using (var archive = new ZipArchive(buffer, ZipArchiveMode.Read, true))
            {
                if (archive.Entries.Count > 128 || archive.Entries.Sum(entry => entry.Length) > MaxExpandedBytes)
                    throw new ImportValidationException("导入文件展开后超出资源限制。");
                if (archive.Entries.Select(entry => entry.FullName).Distinct(StringComparer.OrdinalIgnoreCase).Count() != archive.Entries.Count)
                    throw new ImportValidationException("导入文件包含重复部件。");
                foreach (var entry in archive.Entries)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    if (entry.FullName.Contains("vbaProject", StringComparison.OrdinalIgnoreCase)
                        || entry.FullName.Contains("externalLinks/", StringComparison.OrdinalIgnoreCase))
                        throw new ImportValidationException("导入文件不能包含宏或外部引用。");
                    if (!entry.FullName.EndsWith(".rels", StringComparison.OrdinalIgnoreCase)) continue;
                    using var content = entry.Open();
                    using var relations = XmlReader.Create(content, new XmlReaderSettings {
                        DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null, MaxCharactersInDocument = MaxExpandedBytes });
                    while (relations.Read())
                        if (relations.NodeType == XmlNodeType.Element
                            && string.Equals(relations.GetAttribute("TargetMode"), "External", StringComparison.OrdinalIgnoreCase))
                            throw new ImportValidationException("导入文件不能包含外部链接。");
                }
            }
            buffer.Position = 0;
            using var workbook = SpreadsheetDocument.Open(buffer, false);
            if (workbook.DocumentType != SpreadsheetDocumentType.Workbook)
                throw new ImportValidationException("请上传不含宏的XLSX工作簿。");
            var main = workbook.WorkbookPart ?? throw new ImportValidationException("工作簿结构无效。");
            var sheets = main.Workbook?.Sheets?.Elements<Sheet>().ToList();
            if (sheets == null || sheets.Count != 1 || sheets[0].Id?.Value == null)
                throw new ImportValidationException("导入文件必须只包含一个工作表。");
            if (sheets[0].State?.Value == SheetStateValues.Hidden || sheets[0].State?.Value == SheetStateValues.VeryHidden)
                throw new ImportValidationException("导入工作表不能隐藏。");
            var part = main.GetPartById(sheets[0].Id!.Value!) as WorksheetPart
                ?? throw new ImportValidationException("工作表结构无效。");
            var shared = new List<string>();
            if (main.SharedStringTablePart != null)
            {
                using var sharedReader = OpenXmlReader.Create(main.SharedStringTablePart);
                while (sharedReader.Read())
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    if (sharedReader.ElementType != typeof(SharedStringItem) || !sharedReader.IsStartElement) continue;
                    if (shared.Count == 50000) throw new ImportValidationException("共享文本数量超限。");
                    var value = sharedReader.LoadCurrentElement()!.InnerText;
                    if (value.Length > 4096) throw new ImportValidationException("单元格文本不能超过4096个字符。");
                    shared.Add(value);
                }
            }
            var result = new List<ExcelImportRow>();
            var lastRow = 0;
            var headerRead = false;
            var visitedRows = 0;
            using var reader = OpenXmlReader.Create(part);
            while (reader.Read())
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (reader.ElementType == typeof(MergeCells) && reader.IsStartElement)
                    throw new ImportValidationException("导入模板不能包含合并单元格。");
                if (reader.ElementType != typeof(Row) || !reader.IsStartElement) continue;
                if (++visitedRows > 10000) throw new ImportValidationException("工作表总行数超限，请删除多余空白行。");
                var row = (Row)reader.LoadCurrentElement()!;
                var rowNumber = (int)(row.RowIndex?.Value ?? 0);
                if (rowNumber <= lastRow || rowNumber > 1048576)
                    throw new ImportValidationException("工作表行号无效或顺序错误。");
                lastRow = rowNumber;
                var values = new string?[headers.Count];
                var lastColumn = -1;
                foreach (var cell in row.Elements<Cell>())
                {
                    var reference = cell.CellReference?.Value ?? "";
                    var split = 0;
                    var column = 0;
                    while (split < reference.Length && reference[split] is >= 'A' and <= 'Z')
                        column = checked(column * 26 + reference[split++] - 'A' + 1);
                    if (column is < 1 or > 16 || column > headers.Count || column - 1 <= lastColumn
                        || !int.TryParse(reference.AsSpan(split), NumberStyles.None, CultureInfo.InvariantCulture, out var cellRow) || cellRow != rowNumber)
                        throw new ImportValidationException($"第{rowNumber}行包含无效列或模板之外的列。");
                    lastColumn = column - 1;
                    if (cell.CellFormula != null) throw new ImportValidationException($"第{rowNumber}行包含公式，请改为文本值。");
                    string? value;
                    if (cell.DataType?.Value == CellValues.SharedString)
                    {
                        if (!int.TryParse(cell.CellValue?.Text, NumberStyles.None, CultureInfo.InvariantCulture, out var sharedIndex)
                            || sharedIndex < 0 || sharedIndex >= shared.Count)
                            throw new ImportValidationException("共享文本引用无效。");
                        value = shared[sharedIndex];
                    }
                    else if (cell.DataType?.Value == CellValues.InlineString) value = cell.InlineString?.InnerText;
                    else if (cell.DataType?.Value == CellValues.String) value = cell.CellValue?.Text;
                    else if (cell.CellValue == null) value = null;
                    else throw new ImportValidationException($"第{rowNumber}行请使用文本格式，不能导入数字、日期或布尔单元格。");
                    if (value?.Length > 4096) throw new ImportValidationException($"第{rowNumber}行单元格文本过长。");
                    values[column - 1] = value;
                }
                if (!headerRead)
                {
                    if (rowNumber != 1 || !values.Select(value => value?.Trim()).SequenceEqual(headers))
                        throw new ImportValidationException("表头与导入模板不一致，请下载模板后填写。");
                    headerRead = true;
                }
                else if (values.Any(value => !string.IsNullOrWhiteSpace(value)))
                {
                    if (result.Count == MaxRows) throw new ImportValidationException("导入数据不能超过5000行。");
                    result.Add(new(rowNumber, values));
                }
            }
            if (!headerRead || result.Count == 0) throw new ImportValidationException("导入文件没有数据行。");
            return result;
        }
        catch (Exception error) when (error is InvalidDataException or OpenXmlPackageException or XmlException or FormatException or OverflowException)
        {
            throw new ImportValidationException("文件不是有效的XLSX工作簿，请重新下载模板填写。");
        }
    }
}
