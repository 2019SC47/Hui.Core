using Hui.Core.System.Security;

namespace Hui.Core.System.Menus;

public class MenuDto
{
    public Guid Id { get; set; }
    public Guid? ParentId { get; set; }
    public string SystemCode { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? PermissionCode { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Route { get; set; }
    public string? Component { get; set; }
    public string? Icon { get; set; }
    public int Sort { get; set; }
    public bool Visible { get; set; }
    public bool Enabled { get; set; }
}

public sealed class MenuTreeDto : MenuDto
{
    public List<MenuTreeDto> Children { get; set; } = [];
}

public sealed class MenuSystemDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
}

public sealed class BusinessSystemDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Icon { get; set; }
    public string? Description { get; set; }
    public string HomeMenuCode { get; set; } = string.Empty;
    public int Sort { get; set; }
}

public sealed class SaveMenuInput
{
    public Guid? Id { get; set; }
    public Guid? ParentId { get; set; }
    public string SystemCode { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = BusinessSystemCodes.Platform;
    public string Code { get; set; } = string.Empty;
    public string? PermissionCode { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Route { get; set; }
    public string? Component { get; set; }
    public string? Icon { get; set; }
    public int Sort { get; set; }
    public bool Visible { get; set; } = true;
    public bool Enabled { get; set; } = true;
}

public sealed class MenuButtonDto
{
    public Guid Id { get; set; }
    public Guid MenuId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Icon { get; set; }
    public int Sort { get; set; }
    public Guid? ApiActionId { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveMenuButtonInput
{
    public Guid? Id { get; set; }
    public Guid MenuId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Icon { get; set; }
    public int Sort { get; set; }
    public Guid? ApiActionId { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class FuncActionDto
{
    public Guid Id { get; set; }
    public Guid? MenuId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? ApiActionId { get; set; }
    public bool Enabled { get; set; }
}

public sealed class SaveFuncActionInput
{
    public Guid? Id { get; set; }
    public Guid? MenuId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? ApiActionId { get; set; }
    public bool Enabled { get; set; } = true;
}

public static class PermissionCatalogKinds
{
    public const string Page = "page";
    public const string Action = "action";
}

// 只读权限目录：按业务系统返回页面权限及其下的动作权限，供角色授权页展示。
public sealed class PermissionCatalogDto
{
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string BusinessSystemName { get; set; } = string.Empty;
    public List<PermissionCatalogItemDto> Items { get; set; } = [];
}

public sealed class PermissionCatalogItemDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string BusinessSystemCode { get; set; } = string.Empty;
    public string Kind { get; set; } = PermissionCatalogKinds.Page;
    public string? MenuCode { get; set; }
    public List<PermissionCatalogItemDto> Children { get; set; } = [];
}

