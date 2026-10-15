namespace Hui.Core.DataExport;

public static class ExcelExportService
{
    public const int MaxRows = 5000;
    private static readonly SemaphoreSlim Slots = new(2, 2);
    private static readonly ExcelExportWriter Writer = new();

    public static async Task<MemoryStream> ExportAsync<T>(ExportLayoutDto layout,
        IReadOnlyList<ExportColumnDefinition<T>> columns,
        Func<int, CancellationToken, Task<IReadOnlyList<T>>> readRows, string sheetName,
        Func<IReadOnlyList<T>, IReadOnlySet<string>, CancellationToken, Task>? prepareRows = null,
        CancellationToken cancellationToken = default)
    {
        Writer.Validate(layout, columns);
        if (!await Slots.WaitAsync(0, cancellationToken)) throw new ExportBusyException();
        try
        {
            var rows = await readRows(MaxRows + 1, cancellationToken);
            if (rows.Count > MaxRows)
                throw new ExportValidationException("匹配数据超过5000条，请收窄查询条件后导出。后台大批量导出尚未开放。");
            if (prepareRows != null)
                await prepareRows(rows, GetColumnIds(layout.Columns).ToHashSet(StringComparer.Ordinal), cancellationToken);
            var output = new MemoryStream();
            try
            {
                Writer.Write(output, layout, columns, rows, sheetName, cancellationToken);
                output.Position = 0;
                return output;
            }
            catch
            {
                output.Dispose();
                throw;
            }
        }
        finally { Slots.Release(); }
    }

    private static IEnumerable<string> GetColumnIds(IEnumerable<ExportColumnDto> columns)
    {
        foreach (var column in columns)
        {
            if (column.Children.Count == 0) yield return column.ColumnId!;
            else foreach (var childId in GetColumnIds(column.Children)) yield return childId;
        }
    }
}

public sealed class ExportBusyException : Exception;
