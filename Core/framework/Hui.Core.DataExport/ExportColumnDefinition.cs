namespace Hui.Core.DataExport;

public sealed class ExportColumnDefinition<T>
{
    public required string Id { get; init; }
    public required ExportCellKind Kind { get; init; }
    public required Func<T, object?> Value { get; init; }
    public string? NumberFormat { get; init; }
}
