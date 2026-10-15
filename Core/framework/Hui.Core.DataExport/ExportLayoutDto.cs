using System.Text.Json.Serialization;

namespace Hui.Core.DataExport;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed class ExportLayoutDto
{
    public int SchemaVersion { get; set; } = 1;
    public List<ExportColumnDto> Columns { get; set; } = [];
    public string TimeZone { get; set; } = "UTC";
}
