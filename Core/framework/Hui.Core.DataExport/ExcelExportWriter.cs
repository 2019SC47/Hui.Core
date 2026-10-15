using System.Globalization;
using System.Xml;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;

namespace Hui.Core.DataExport;

public sealed class ExcelExportWriter
{
    public void Validate<T>(ExportLayoutDto layout, IReadOnlyList<ExportColumnDefinition<T>> definitions)
        => Prepare(layout, definitions);

    public void Write<T>(Stream output, ExportLayoutDto layout,
        IReadOnlyList<ExportColumnDefinition<T>> definitions, IEnumerable<T> rows, string sheetName,
        CancellationToken cancellationToken = default)
    {
        var plan = Prepare(layout, definitions);
        ValidateText(sheetName, 31, "工作表名称");
        if (string.IsNullOrWhiteSpace(sheetName) || sheetName.IndexOfAny(['[', ']', ':', '*', '?', '/', '\\']) >= 0
            || sheetName.StartsWith('\'') || sheetName.EndsWith('\''))
            throw new ExportValidationException("工作表名称无效。");
        cancellationToken.ThrowIfCancellationRequested();

        using var document = SpreadsheetDocument.Create(output, SpreadsheetDocumentType.Workbook, true);
        var workbookPart = document.AddWorkbookPart();
        workbookPart.Workbook = new Workbook();
        var stylePart = workbookPart.AddNewPart<WorkbookStylesPart>();
        stylePart.Stylesheet = CreateStyles(plan.Leaves);
        stylePart.Stylesheet.Save();
        var worksheetPart = workbookPart.AddNewPart<WorksheetPart>();
        using (var writer = OpenXmlWriter.Create(worksheetPart))
        {
            writer.WriteStartElement(new Worksheet());
            writer.WriteElement(new SheetViews(new SheetView(
                new Pane { VerticalSplit = plan.Depth, TopLeftCell = $"A{plan.Depth + 1}",
                    ActivePane = PaneValues.BottomLeft, State = PaneStateValues.Frozen },
                new Selection { Pane = PaneValues.BottomLeft, ActiveCell = $"A{plan.Depth + 1}",
                    SequenceOfReferences = new ListValue<StringValue> { InnerText = $"A{plan.Depth + 1}" } })
                { WorkbookViewId = 0U }));
            var columns = new Columns();
            for (var index = 0; index < plan.Leaves.Count; index++)
                columns.Append(new Column { Min = (uint)index + 1, Max = (uint)index + 1,
                    Width = Math.Round(((plan.Leaves[index].Node.Width ?? 160) - 5) / 7, 2), CustomWidth = true });
            writer.WriteElement(columns);
            writer.WriteStartElement(new SheetData());
            for (var depth = 1; depth <= plan.Depth; depth++)
            {
                writer.WriteStartElement(new Row { RowIndex = (uint)depth });
                foreach (var header in plan.Headers.Where(x => x.Depth == depth))
                    writer.WriteElement(TextCell(CellReference(header.StartColumn, depth), header.Title, 1));
                writer.WriteEndElement();
            }
            var rowIndex = plan.Depth;
            foreach (var row in rows)
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (++rowIndex > 1_048_576)
                    throw new ExportValidationException("导出数据超过 Excel 单工作表行数上限，请拆分导出。");
                writer.WriteStartElement(new Row { RowIndex = (uint)rowIndex });
                for (var columnIndex = 0; columnIndex < plan.Leaves.Count; columnIndex++)
                {
                    var leaf = plan.Leaves[columnIndex];
                    var value = leaf.Definition.Value(row);
                    var reference = CellReference(columnIndex + 1, rowIndex);
                    writer.WriteElement(DataCell(reference, value, leaf.Definition, (uint)columnIndex + 3, plan.TimeZone));
                }
                writer.WriteEndElement();
            }
            writer.WriteEndElement();
            var merges = new MergeCells();
            foreach (var header in plan.Headers)
            {
                var bottom = header.IsLeaf ? plan.Depth : header.Depth;
                if (header.EndColumn > header.StartColumn || bottom > header.Depth)
                    merges.Append(new MergeCell { Reference = $"{CellReference(header.StartColumn, header.Depth)}:{CellReference(header.EndColumn, bottom)}" });
            }
            if (merges.HasChildren)
                writer.WriteElement(merges);
            writer.WriteEndElement();
        }
        workbookPart.Workbook.Append(new Sheets(new Sheet { Id = workbookPart.GetIdOfPart(worksheetPart), SheetId = 1U, Name = sheetName }));
        workbookPart.Workbook.Save();
    }

    private static ExportPlan<T> Prepare<T>(ExportLayoutDto layout, IReadOnlyList<ExportColumnDefinition<T>> definitions)
    {
        if (layout is null)
            throw new ExportValidationException("请提供导出布局。");
        if (layout.SchemaVersion != 1)
            throw new ExportValidationException("导出布局版本不受支持，请刷新页面后重试。");
        if (layout.Columns is null || layout.Columns.Count == 0)
            throw new ExportValidationException("请选择至少一个可导出列。");
        if (string.IsNullOrWhiteSpace(layout.TimeZone))
            throw new ExportValidationException("请提供有效的导出时区。");
        TimeZoneInfo timeZone;
        try { timeZone = TimeZoneInfo.FindSystemTimeZoneById(layout.TimeZone); }
        catch (Exception exception) when (exception is TimeZoneNotFoundException or InvalidTimeZoneException)
        { throw new ExportValidationException("导出时区无效。"); }
        var registered = definitions.ToDictionary(x => x.Id, StringComparer.Ordinal);
        var used = new HashSet<string>(StringComparer.Ordinal);
        var leaves = new List<ExportLeaf<T>>();
        var headers = new List<ExportHeader>();
        var nodeCount = 0;
        var maxDepth = 0;

        void Visit(ExportColumnDto node, int depth)
        {
            if (node is null || node.Children is null)
                throw new ExportValidationException("导出列及其子列不能为 null。");
            if (++nodeCount > 128 || depth > 6)
                throw new ExportValidationException("导出布局最多支持 128 个节点和 6 层表头。");
            if (node.Width.HasValue && (!double.IsFinite(node.Width.Value) || node.Width < 40 || node.Width > 600))
                throw new ExportValidationException("导出列宽须在 40 至 600 像素之间。");
            ValidateText(node.Title ?? "", 100, "导出表头");
            if (node.Title?.IndexOfAny(['<', '>']) >= 0)
                throw new ExportValidationException("导出表头只能使用纯文本。");
            var isLeaf = node.Children.Count == 0;
            var startColumn = leaves.Count + 1;
            if (isLeaf)
            {
                if (string.IsNullOrWhiteSpace(node.ColumnId) || !registered.TryGetValue(node.ColumnId, out var definition))
                    throw new ExportValidationException("导出布局包含未注册的列，请刷新页面后重试。");
                if (!used.Add(node.ColumnId))
                    throw new ExportValidationException("导出布局中同一列不能重复出现。");
                if (!Enum.IsDefined(definition.Kind))
                    throw new ExportValidationException("导出列的数据类型不受支持。");
                if (node.FormatId is not null && (definition.Kind != ExportCellKind.DateTime
                    || node.FormatId is not ("dateTimeMinute" or "dateTimeSecond" or "date")))
                    throw new ExportValidationException("导出列的显示格式不受支持。");
                if (leaves.Count >= 64)
                    throw new ExportValidationException("每次最多导出 64 列。");
                leaves.Add(new ExportLeaf<T>(node, definition));
                maxDepth = Math.Max(maxDepth, depth);
            }
            else
            {
                if (node.FormatId is not null)
                    throw new ExportValidationException("分组表头不能指定数据格式。");
                if (!string.IsNullOrEmpty(node.ColumnId))
                    throw new ExportValidationException("分组表头不能同时指定数据列。");
                foreach (var child in node.Children)
                    Visit(child, depth + 1);
            }
            var title = node.Title ?? node.ColumnId ?? "";
            ValidateText(title, 100, "导出表头");
            headers.Add(new ExportHeader(depth, startColumn, leaves.Count, title, isLeaf));
        }

        foreach (var node in layout.Columns)
            Visit(node, 1);
        return new ExportPlan<T>(leaves, headers.OrderBy(x => x.StartColumn).ToList(), maxDepth, timeZone);
    }

    private static Cell DataCell<T>(string reference, object? value, ExportColumnDefinition<T> definition,
        uint styleIndex, TimeZoneInfo timeZone)
    {
        if (value is null)
            return new Cell { CellReference = reference, StyleIndex = styleIndex };
        switch (definition.Kind)
        {
            case ExportCellKind.Text:
                return TextCell(reference, Convert.ToString(value, CultureInfo.InvariantCulture) ?? "", styleIndex);
            case ExportCellKind.Number:
                if (value is not (byte or sbyte or short or ushort or int or uint or long or ulong or float or double or decimal)
                    || value is double doubleValue && !double.IsFinite(doubleValue)
                    || value is float floatValue && !float.IsFinite(floatValue))
                    throw new ExportValidationException($"单元格 {reference} 的数字无法写入 Excel。");
                return new Cell { CellReference = reference, StyleIndex = styleIndex, DataType = CellValues.Number,
                    CellValue = new CellValue(Convert.ToString(value, CultureInfo.InvariantCulture)!) };
            case ExportCellKind.DateTime:
                DateTime utc;
                if (value is DateTimeOffset offset)
                    utc = offset.UtcDateTime;
                else if (value is DateTime dateTime)
                    utc = dateTime.Kind == DateTimeKind.Local ? dateTime.ToUniversalTime() : DateTime.SpecifyKind(dateTime, DateTimeKind.Utc);
                else
                    throw new ExportValidationException($"单元格 {reference} 的日期无法写入 Excel。");
                var localDate = TimeZoneInfo.ConvertTimeFromUtc(utc, timeZone);
                if (localDate.Year < 1900)
                    throw new ExportValidationException($"单元格 {reference} 的日期早于 Excel 支持范围。");
                var serialDate = localDate.ToOADate();
                // Excel 的 1900 日期系统包含虚构的闰日，3 月以前比 OA 序列少一天。
                if (localDate < new DateTime(1900, 3, 1))
                    serialDate--;
                return new Cell { CellReference = reference, StyleIndex = styleIndex, DataType = CellValues.Number,
                    CellValue = new CellValue(serialDate.ToString("R", CultureInfo.InvariantCulture)) };
            default:
                throw new ExportValidationException("导出列的数据类型不受支持。");
        }
    }

    private static Cell TextCell(string reference, string value, uint styleIndex)
    {
        ValidateText(value, 32_767, $"单元格 {reference}");
        return new Cell { CellReference = reference, StyleIndex = styleIndex, DataType = CellValues.InlineString,
            InlineString = new InlineString(new Text(value) { Space = SpaceProcessingModeValues.Preserve }) };
    }

    private static void ValidateText(string value, int limit, string label)
    {
        if (value.Length > limit)
            throw new ExportValidationException($"{label}超过 {limit} 字符，请缩短后重试。");
        try { XmlConvert.VerifyXmlChars(value); }
        catch (XmlException) { throw new ExportValidationException($"{label}包含 Excel 不支持的字符。"); }
    }

    private static Stylesheet CreateStyles<T>(IReadOnlyList<ExportLeaf<T>> leaves)
    {
        var formats = new NumberingFormats();
        var cellFormats = new CellFormats(
            new CellFormat { FontId = 0U, FillId = 0U, BorderId = 0U, FormatId = 0U },
            new CellFormat { FontId = 1U, FillId = 2U, BorderId = 0U, FormatId = 0U,
                ApplyAlignment = true, Alignment = new Alignment { Horizontal = HorizontalAlignmentValues.Center, Vertical = VerticalAlignmentValues.Center, WrapText = true } },
            new CellFormat { FontId = 0U, FillId = 0U, BorderId = 0U, FormatId = 0U });
        for (var index = 0; index < leaves.Count; index++)
        {
            var definition = leaves[index].Definition;
            var format = definition.Kind switch
            {
                ExportCellKind.DateTime => leaves[index].Node.FormatId switch
                {
                    "dateTimeSecond" => "yyyy-mm-dd hh:mm:ss",
                    "date" => "yyyy-mm-dd",
                    _ => "yyyy-mm-dd hh:mm"
                },
                ExportCellKind.Number => definition.NumberFormat ?? "General",
                _ => "@"
            };
            var formatId = (uint)index + 164;
            formats.Append(new NumberingFormat { NumberFormatId = formatId, FormatCode = format });
            cellFormats.Append(new CellFormat { FontId = 0U, FillId = 0U, BorderId = 0U, FormatId = 0U,
                NumberFormatId = formatId, ApplyNumberFormat = true, ApplyAlignment = true,
                Alignment = new Alignment { Vertical = VerticalAlignmentValues.Top, WrapText = true } });
        }
        formats.Count = (uint)formats.ChildElements.Count;
        cellFormats.Count = (uint)cellFormats.ChildElements.Count;
        return new Stylesheet(formats,
            new Fonts(new Font(new FontSize { Val = 11D }, new FontName { Val = "Calibri" }),
                new Font(new Bold(), new FontSize { Val = 11D }, new FontName { Val = "Calibri" })) { Count = 2U },
            new Fills(new Fill(new PatternFill { PatternType = PatternValues.None }),
                new Fill(new PatternFill { PatternType = PatternValues.Gray125 }),
                new Fill(new PatternFill(new ForegroundColor { Rgb = "FFE8EEF5" }, new BackgroundColor { Indexed = 64U }) { PatternType = PatternValues.Solid })) { Count = 3U },
            new Borders(new Border(new LeftBorder(), new RightBorder(), new TopBorder(), new BottomBorder(), new DiagonalBorder())) { Count = 1U },
            new CellStyleFormats(new CellFormat { FontId = 0U, FillId = 0U, BorderId = 0U, NumberFormatId = 0U }) { Count = 1U },
            cellFormats,
            new CellStyles(new CellStyle { Name = "Normal", FormatId = 0U, BuiltinId = 0U }) { Count = 1U });
    }

    private static string CellReference(int column, int row)
    {
        var letters = "";
        while (column > 0)
        {
            column--;
            letters = (char)('A' + column % 26) + letters;
            column /= 26;
        }
        return letters + row.ToString(CultureInfo.InvariantCulture);
    }

    private sealed record ExportLeaf<T>(ExportColumnDto Node, ExportColumnDefinition<T> Definition);
    private sealed record ExportHeader(int Depth, int StartColumn, int EndColumn, string Title, bool IsLeaf);
    private sealed record ExportPlan<T>(List<ExportLeaf<T>> Leaves, List<ExportHeader> Headers, int Depth, TimeZoneInfo TimeZone);
}
