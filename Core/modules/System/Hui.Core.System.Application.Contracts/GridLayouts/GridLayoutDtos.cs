using System.ComponentModel.DataAnnotations;

namespace Hui.Core.System.GridLayouts;

public sealed class GridLayoutContextDto
{
    public bool IsLayoutAdmin { get; set; }
    public List<GridLayoutItemDto> Layouts { get; set; } = [];
    public List<GridLayoutPointerDto> Preferreds { get; set; } = [];
    public List<GridLayoutPointerDto> PublicDefaults { get; set; } = [];
    public List<GridColumnPermDto> ColumnPerms { get; set; } = [];
}

public sealed class GridLayoutItemDto
{
    public string GridKey { get; set; } = string.Empty;
    public string SceneKey { get; set; } = string.Empty;
    public Guid LayoutCode { get; set; }
    public string LayoutName { get; set; } = string.Empty;
    public string ScopeType { get; set; } = string.Empty;
    public string LayoutJson { get; set; } = string.Empty;
    public Guid OwnerUserId { get; set; }
    public bool IsOwner { get; set; }
}

public sealed class GridLayoutPointerDto
{
    public string GridKey { get; set; } = string.Empty;
    public string SceneKey { get; set; } = string.Empty;
    public Guid LayoutCode { get; set; }
}

public sealed class CreateGridLayoutInput
{
    [StringLength(32)] public string? SystemCode { get; set; }
    [StringLength(32)] public string? BusinessSystemCode { get; set; }
    [Required, StringLength(128)] public string MenuCode { get; set; } = string.Empty;
    [Required, StringLength(128)] public string GridKey { get; set; } = string.Empty;
    [StringLength(64)] public string? SceneKey { get; set; }
    [Required, StringLength(200)] public string LayoutName { get; set; } = string.Empty;
    [Required, StringLength(1)] public string ScopeType { get; set; } = "U";
    [Required] public string LayoutJson { get; set; } = string.Empty;
}

public sealed class UpdateGridLayoutInput
{
    [StringLength(200)] public string? LayoutName { get; set; }
    public string? LayoutJson { get; set; }
}

public sealed class SetGridLayoutPointerInput
{
    [StringLength(32)] public string? SystemCode { get; set; }
    [StringLength(32)] public string? BusinessSystemCode { get; set; }
    [Required, StringLength(128)] public string MenuCode { get; set; } = string.Empty;
    [Required, StringLength(128)] public string GridKey { get; set; } = string.Empty;
    [StringLength(64)] public string? SceneKey { get; set; }
    public Guid LayoutCode { get; set; }
}

public sealed class GridColumnPermConfigDto
{
    public List<GridColumnPermRoleDto> Roles { get; set; } = [];
    public List<GridColumnPermDto> Perms { get; set; } = [];
}

public sealed class GridColumnPermRoleDto
{
    public string RoleId { get; set; } = string.Empty;
    public string RoleName { get; set; } = string.Empty;
}

public sealed class GridColumnPermDto
{
    public string GridKey { get; set; } = string.Empty;
    public string SceneKey { get; set; } = string.Empty;
    public string RoleId { get; set; } = string.Empty;
    public string ColumnId { get; set; } = string.Empty;
    public bool CanView { get; set; }
    public bool CanEdit { get; set; }
}

public sealed class SaveGridColumnPermInput
{
    [StringLength(32)] public string? SystemCode { get; set; }
    [StringLength(32)] public string? BusinessSystemCode { get; set; }
    [Required, StringLength(128)] public string MenuCode { get; set; } = string.Empty;
    [Required, StringLength(128)] public string GridKey { get; set; } = string.Empty;
    [StringLength(64)] public string? SceneKey { get; set; }
    [MinLength(1)] public List<SaveGridColumnPermRowInput> Rows { get; set; } = [];
}

public sealed class SaveGridColumnPermRowInput
{
    [Required, StringLength(64)] public string RoleId { get; set; } = string.Empty;
    [Required, StringLength(128)] public string ColumnId { get; set; } = string.Empty;
    public bool CanView { get; set; } = true;
    public bool CanEdit { get; set; } = true;
}
