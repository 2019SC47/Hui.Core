namespace Hui.Core.DataExport;

public sealed record ExportColumnInfoDto(string ColumnId, string Kind, IReadOnlyList<string> FormatIds);
