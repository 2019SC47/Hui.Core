using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Hui.Core.DataExport;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed class ExportRequest<TFilter> where TFilter : class, new()
{
    [Required]
    public TFilter Filters { get; set; } = new();
    [Required]
    public ExportLayoutDto Layout { get; set; } = new();
}
