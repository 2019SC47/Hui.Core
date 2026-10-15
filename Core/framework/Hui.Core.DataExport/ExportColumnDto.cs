using System.Text.Json.Serialization;

namespace Hui.Core.DataExport;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed class ExportColumnDto
{
    public string? ColumnId { get; set; }
    public string? Title { get; set; }
    public double? Width { get; set; }
    public string? FormatId { get; set; }
    public List<ExportColumnDto> Children { get; set; } = [];
}
