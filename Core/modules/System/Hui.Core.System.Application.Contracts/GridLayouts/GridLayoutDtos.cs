using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace Hui.Core.System.GridLayouts;

public sealed class GridLayoutDto
{
    public Guid Id { get; set; }
    public string MenuCode { get; set; } = string.Empty;
    public string LayoutKey { get; set; } = string.Empty;
    public JsonElement Columns { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class SaveGridLayoutInput
{
    [Required]
    [StringLength(64)]
    public string MenuCode { get; set; } = string.Empty;

    [Required]
    [StringLength(64)]
    public string LayoutKey { get; set; } = string.Empty;

    public JsonElement Columns { get; set; }
}
