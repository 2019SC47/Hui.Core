namespace Hui.Core.DataExport;

[AttributeUsage(AttributeTargets.Property)]
public sealed class ExportColumnAttribute(string? id = null) : Attribute
{
    public string? Id { get; } = id;
    public string? NumberFormat { get; set; }
}
