using Hui.Core.Identifiers;
using Hui.Core.System.Authorization;
using Hui.Core.System.Entities;
using Hui.Core.System.Security;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Menus;

public sealed class MenuService(ISqlSugarClient db, UserPermissionService permissionService) : ITransientDependency
{
    public static List<MenuSystemDto> GetSystems() =>
    [
        new() { Code = MenuSystemCodes.Admin, Name = "AdminWeb" },
        new() { Code = MenuSystemCodes.ExtJs, Name = "ExtJS" },
        new() { Code = MenuSystemCodes.Web, Name = "Web" },
        new() { Code = MenuSystemCodes.H5, Name = "H5" },
        new() { Code = MenuSystemCodes.UniApp, Name = "UniApp" },
        new() { Code = MenuSystemCodes.Wpf, Name = "WPF" },
        new() { Code = MenuSystemCodes.Electron, Name = "Electron" },
        new() { Code = MenuSystemCodes.BigScreen, Name = "BigScreen" }
    ];

    public Task<List<BusinessSystemDto>> GetBusinessSystemsAsync() => db.Queryable<SBusinessSystem>()
        .Where(x => x.Enabled)
        .OrderBy(x => x.Sort)
        .Select(x => new BusinessSystemDto
        {
            Code = x.Code,
            Name = x.Name,
            Icon = x.Icon,
            Description = x.Description,
            HomeMenuCode = x.HomeMenuCode,
            Sort = x.Sort
        }).ToListAsync();

    public async Task<List<BusinessSystemDto>> GetMyBusinessSystemsAsync(string systemCode, Guid userId)
    {
        systemCode = NormalizeSystemCode(systemCode);
        var menus = await GetListAsync(systemCode);
        menus = menus.Where(x => x.Enabled && x.Visible).ToList();

        var permCodes = await permissionService.GetPermissionCodesAsync(userId);
        var allowedBusinessCodes = permCodes.Contains("*")
            ? menus.Select(x => x.BusinessSystemCode).Distinct().ToList()
            : menus.Where(x => permCodes.Contains(x.PermissionCode ?? x.Code))
                .Select(x => x.BusinessSystemCode)
                .Distinct()
                .ToList();

        if (allowedBusinessCodes.Count == 0) return [];
        return await db.Queryable<SBusinessSystem>()
            .Where(x => x.Enabled && allowedBusinessCodes.Contains(x.Code))
            .OrderBy(x => x.Sort)
            .Select(x => new BusinessSystemDto
            {
                Code = x.Code,
                Name = x.Name,
                Icon = x.Icon,
                Description = x.Description,
                HomeMenuCode = x.HomeMenuCode,
                Sort = x.Sort
            }).ToListAsync();
    }

    public Task<List<MenuDto>> GetListAsync(string systemCode, string? businessSystemCode = null)
    {
        systemCode = NormalizeSystemCode(systemCode);
        businessSystemCode = NormalizeOptionalBusinessSystemCode(businessSystemCode);
        return db.Queryable<SMenu>()
            .Where(x => x.SystemCode == systemCode)
            .WhereIF(!string.IsNullOrWhiteSpace(businessSystemCode), x => x.BusinessSystemCode == businessSystemCode)
            .OrderBy(x => x.Sort)
            .Select(x => new MenuDto
            {
                Id = x.Id,
                ParentId = x.ParentId,
                SystemCode = x.SystemCode,
                BusinessSystemCode = x.BusinessSystemCode,
                Code = x.Code,
                PermissionCode = x.PermissionCode,
                Name = x.Name,
                Route = x.Route,
                Component = x.Component,
                Icon = x.Icon,
                Sort = x.Sort,
                Visible = x.Visible,
                Enabled = x.Enabled
            }).ToListAsync();
    }

    public async Task<List<MenuTreeDto>> GetTreeAsync(string systemCode, string? businessSystemCode = null)
    {
        return BuildTree(await GetListAsync(systemCode, businessSystemCode));
    }

    public async Task<List<MenuTreeDto>> GetMyTreeAsync(string systemCode, Guid userId, string? businessSystemCode = null)
    {
        var menus = await GetListAsync(systemCode, businessSystemCode);
        menus = menus.Where(x => x.Enabled && x.Visible).ToList();

        var permCodes = await permissionService.GetPermissionCodesAsync(userId);
        if (permCodes.Contains("*"))
        {
            return BuildTree(menus);
        }

        var allowedIds = menus
            .Where(x => permCodes.Contains(x.PermissionCode ?? x.Code))
            .Select(x => x.Id)
            .ToHashSet();

        var map = menus.ToDictionary(x => x.Id);
        foreach (var id in allowedIds.ToArray())
        {
            var currentId = id;
            while (map.TryGetValue(currentId, out var current) && current.ParentId.HasValue)
            {
                allowedIds.Add(current.ParentId.Value);
                currentId = current.ParentId.Value;
            }
        }

        return BuildTree(menus.Where(x => allowedIds.Contains(x.Id)).ToList());
    }

    public Task<List<string>> GetMyPermissionsAsync(Guid userId) =>
        permissionService.GetPermissionCodesAsync(userId);

    public async Task<List<PermissionCatalogDto>> GetPermissionCatalogAsync()
    {
        var menus = await db.Queryable<SMenu>()
            .Where(x => x.Enabled)
            .OrderBy(x => x.Sort)
            .Select(x => new
            {
                x.Id,
                x.SystemCode,
                x.BusinessSystemCode,
                x.Code,
                x.PermissionCode,
                x.Name,
                x.Component,
                x.Sort
            }).ToListAsync();

        // 同一业务页面在 admin / extjs 等客户端重复实现，按权限码合并为一个目录项；
        // 代表行优先取编码与权限码一致的行（目录页可能把首页权限指向首个叶子），再取 admin 行。
        var representatives = menus
            .GroupBy(x => (x.BusinessSystemCode, x.PermissionCode ?? x.Code))
            .Select(group => group
                .OrderBy(x => x.Code == (x.PermissionCode ?? x.Code) ? 0 : 1)
                .ThenBy(x => x.SystemCode == MenuSystemCodes.Admin ? 0 : 1)
                .ThenBy(x => x.Sort)
                .First())
            .ToList();

        var businessCodes = representatives.Select(x => x.BusinessSystemCode).Distinct().ToList();
        var businesses = await db.Queryable<SBusinessSystem>()
            .Where(x => x.Enabled && businessCodes.Contains(x.Code))
            .OrderBy(x => x.Sort)
            .Select(x => new { x.Code, x.Name })
            .ToListAsync();

        var buttons = await db.Queryable<SMenuButton>()
            .Where(x => x.Enabled)
            .Select(x => new { x.Code, x.MenuId })
            .ToListAsync();

        var actions = await db.Queryable<SFuncAction>()
            .Where(x => x.Enabled)
            .Select(x => new { x.Code, x.Name, x.MenuId })
            .ToListAsync();

        var menuById = menus.ToDictionary(x => x.Id);

        // 动作权限必须能定位到页面才进入目录；页面归属优先取功能动作自身绑定，其次取同名按钮绑定。
        var boundActions = new List<(string BusinessSystemCode, string GroupCode, string MenuCode, string Code, string Name)>();
        var buttonMenuIds = buttons
            .Where(x => menuById.ContainsKey(x.MenuId))
            .GroupBy(x => x.Code)
            .ToDictionary(x => x.Key, x => x.First().MenuId);
        foreach (var action in actions)
        {
            var menuId = action.MenuId ?? buttonMenuIds.GetValueOrDefault(action.Code);
            if (menuId == Guid.Empty || !menuById.TryGetValue(menuId, out var menu)) continue;
            // 动作挂到绑定菜单所属的权限码组：绑定目录行（如 oa.workflow）时动作跟随该组代表页面，不因目录行过滤而丢失。
            boundActions.Add((menu.BusinessSystemCode, menu.PermissionCode ?? menu.Code, menu.Code, action.Code, action.Name));
        }

        var actionsByPageKey = boundActions
            .GroupBy(x => (x.BusinessSystemCode, x.GroupCode))
            .ToDictionary(
                x => x.Key,
                x => x.GroupBy(action => action.Code)
                    .Select(group => group.First())
                    .OrderBy(action => action.Code)
                    .Select(action => new PermissionCatalogItemDto
                    {
                        Code = action.Code,
                        Name = action.Name,
                        BusinessSystemCode = action.BusinessSystemCode,
                        MenuCode = action.MenuCode,
                        Kind = PermissionCatalogKinds.Action
                    }).ToList());

        // 目录型菜单行（component 为空）没有页面可打开，勾不勾都无运行时副作用，不进目录；
        // 其下动作已按权限码组挂到组内代表页面（见 boundActions 的 GroupCode 归组）。
        var pages = representatives
            .Where(x => !string.IsNullOrWhiteSpace(x.Component))
            .Select(x => new PermissionCatalogItemDto
            {
                Code = x.PermissionCode ?? x.Code,
                Name = x.Name,
                BusinessSystemCode = x.BusinessSystemCode,
                MenuCode = x.Code,
                Kind = PermissionCatalogKinds.Page
            })
            .ToList();

        foreach (var page in pages)
        {
            actionsByPageKey.TryGetValue((page.BusinessSystemCode, page.Code), out var children);
            page.Children = children ?? [];
        }

        return businesses
            .Select(business => new PermissionCatalogDto
            {
                BusinessSystemCode = business.Code,
                BusinessSystemName = business.Name,
                Items = pages
                    .Where(x => x.BusinessSystemCode == business.Code)
                    .OrderBy(x => x.Code)
                    .ToList()
            }).ToList();
    }

    public async Task<Guid> SaveAsync(SaveMenuInput input)
    {
        var systemCode = NormalizeSystemCode(input.SystemCode);
        var businessSystemCode = NormalizeRequiredBusinessSystemCode(input.BusinessSystemCode);
        if (string.IsNullOrWhiteSpace(input.Code) || string.IsNullOrWhiteSpace(input.Name))
        {
            throw new UserFriendlyException("菜单编码和名称不能为空。");
        }

        if (!await db.Queryable<SBusinessSystem>().AnyAsync(x => x.Code == businessSystemCode && x.Enabled))
        {
            throw new UserFriendlyException("业务系统不存在或已停用。");
        }

        if (input.ParentId.HasValue)
        {
            var parent = await db.Queryable<SMenu>()
                .Where(x => x.Id == input.ParentId.Value)
                .FirstAsync();
            if (parent == null || parent.SystemCode != systemCode || parent.BusinessSystemCode != businessSystemCode)
            {
                throw new UserFriendlyException("父菜单必须属于同一客户端和业务系统。");
            }
            if (input.Id.HasValue &&
                (input.ParentId.Value == input.Id.Value ||
                 await IsDescendantAsync(input.Id.Value, input.ParentId.Value, systemCode)))
            {
                throw new UserFriendlyException("不能把菜单移动到自己的下级菜单。");
            }
        }

        var duplicate = await db.Queryable<SMenu>()
            .Where(x => x.SystemCode == systemCode && x.Code == input.Code.Trim())
            .WhereIF(input.Id.HasValue, x => x.Id != input.Id!.Value)
            .AnyAsync();
        if (duplicate)
        {
            throw new UserFriendlyException("菜单编码已存在。");
        }

        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            await db.Updateable<SMenu>()
                .SetColumns(x => new SMenu
                {
                    ParentId = input.ParentId,
                    SystemCode = systemCode,
                    BusinessSystemCode = businessSystemCode,
                    Code = input.Code.Trim(),
                    PermissionCode = NormalizePermissionCode(input.PermissionCode, input.Code),
                    Name = input.Name.Trim(),
                    Route = input.Route,
                    Component = input.Component,
                    Icon = input.Icon,
                    Sort = input.Sort,
                    Visible = input.Visible,
                    Enabled = input.Enabled,
                    UpdatedAt = now
                })
                .Where(x => x.Id == input.Id.Value)
                .ExecuteCommandAsync();
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new SMenu
        {
            Id = id,
            ParentId = input.ParentId,
            SystemCode = systemCode,
            BusinessSystemCode = businessSystemCode,
            Code = input.Code.Trim(),
            PermissionCode = NormalizePermissionCode(input.PermissionCode, input.Code),
            Name = input.Name.Trim(),
            Route = input.Route,
            Component = input.Component,
            Icon = input.Icon,
            Sort = input.Sort,
            Visible = input.Visible,
            Enabled = input.Enabled,
            CreatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task DeleteAsync(Guid id)
    {
        if (await db.Queryable<SMenu>().AnyAsync(x => x.ParentId == id))
        {
            throw new UserFriendlyException("请先删除子菜单。");
        }
        await db.Deleteable<SMenuButton>().Where(x => x.MenuId == id).ExecuteCommandAsync();
        await db.Deleteable<SFuncAction>().Where(x => x.MenuId == id).ExecuteCommandAsync();
        await db.Deleteable<SMenu>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task<List<MenuButtonDto>> GetButtonsAsync(Guid menuId) => db.Queryable<SMenuButton>()
        .Where(x => x.MenuId == menuId)
        .OrderBy(x => x.Sort)
        .Select(x => new MenuButtonDto
        {
            Id = x.Id, MenuId = x.MenuId, Code = x.Code, Name = x.Name, Icon = x.Icon,
            Sort = x.Sort, ApiActionId = x.ApiActionId, Enabled = x.Enabled
        }).ToListAsync();

    public async Task<Guid> SaveButtonAsync(SaveMenuButtonInput input)
    {
        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            await db.Updateable<SMenuButton>().SetColumns(x => new SMenuButton
            {
                MenuId = input.MenuId, Code = input.Code.Trim(), Name = input.Name.Trim(), Icon = input.Icon,
                Sort = input.Sort, ApiActionId = input.ApiActionId, Enabled = input.Enabled, UpdatedAt = now
            }).Where(x => x.Id == input.Id.Value).ExecuteCommandAsync();
            await SyncApiPermissionCodeAsync(input.ApiActionId, input.Code);
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new SMenuButton
        {
            Id = id, MenuId = input.MenuId, Code = input.Code.Trim(), Name = input.Name.Trim(), Icon = input.Icon,
            Sort = input.Sort, ApiActionId = input.ApiActionId, Enabled = input.Enabled, CreatedAt = now
        }).ExecuteCommandAsync();
        await SyncApiPermissionCodeAsync(input.ApiActionId, input.Code);
        return id;
    }

    public Task DeleteButtonAsync(Guid id) => db.Deleteable<SMenuButton>().Where(x => x.Id == id).ExecuteCommandAsync();

    public Task<List<FuncActionDto>> GetActionsAsync(Guid? menuId) => db.Queryable<SFuncAction>()
        .WhereIF(menuId.HasValue, x => x.MenuId == menuId)
        .OrderBy(x => x.Name)
        .Select(x => new FuncActionDto
        {
            Id = x.Id, MenuId = x.MenuId, Code = x.Code, Name = x.Name, Description = x.Description,
            ApiActionId = x.ApiActionId, Enabled = x.Enabled
        }).ToListAsync();

    public async Task<Guid> SaveActionAsync(SaveFuncActionInput input)
    {
        var now = DateTime.UtcNow;
        if (input.Id.HasValue)
        {
            await db.Updateable<SFuncAction>().SetColumns(x => new SFuncAction
            {
                MenuId = input.MenuId, Code = input.Code.Trim(), Name = input.Name.Trim(), Description = input.Description,
                ApiActionId = input.ApiActionId, Enabled = input.Enabled, UpdatedAt = now
            }).Where(x => x.Id == input.Id.Value).ExecuteCommandAsync();
            await SyncApiPermissionCodeAsync(input.ApiActionId, input.Code);
            return input.Id.Value;
        }

        var id = IdGenerator.New();
        await db.Insertable(new SFuncAction
        {
            Id = id, MenuId = input.MenuId, Code = input.Code.Trim(), Name = input.Name.Trim(), Description = input.Description,
            ApiActionId = input.ApiActionId, Enabled = input.Enabled, CreatedAt = now
        }).ExecuteCommandAsync();
        await SyncApiPermissionCodeAsync(input.ApiActionId, input.Code);
        return id;
    }

    public Task DeleteActionAsync(Guid id) => db.Deleteable<SFuncAction>().Where(x => x.Id == id).ExecuteCommandAsync();

    private static string NormalizeSystemCode(string systemCode)
    {
        if (string.IsNullOrWhiteSpace(systemCode))
        {
            throw new UserFriendlyException("系统编码不能为空。");
        }

        return systemCode.Trim().ToLowerInvariant();
    }

    private async Task<bool> IsDescendantAsync(Guid rootId, Guid candidateId, string systemCode)
    {
        var rows = await db.Queryable<SMenu>()
            .Where(x => x.SystemCode == systemCode)
            .Select(x => new { x.Id, x.ParentId })
            .ToListAsync();
        var map = rows.ToDictionary(x => x.Id);
        var currentId = candidateId;
        var visited = new HashSet<Guid>();
        while (map.TryGetValue(currentId, out var current) && current.ParentId.HasValue)
        {
            if (current.ParentId.Value == rootId) return true;
            if (!visited.Add(currentId)) return true;
            currentId = current.ParentId.Value;
        }
        return false;
    }

    private Task SyncApiPermissionCodeAsync(Guid? apiActionId, string permissionCode)
    {
        if (!apiActionId.HasValue) return Task.CompletedTask;
        var code = permissionCode.Trim();
        return db.Updateable<SApiAction>()
            .SetColumns(x => new SApiAction { PermissionCode = code, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.Id == apiActionId.Value)
            .ExecuteCommandAsync();
    }

    private static List<MenuTreeDto> BuildTree(List<MenuDto> rows)
    {
        var nodes = rows.ToDictionary(
            x => x.Id,
            x => new MenuTreeDto
            {
                Id = x.Id,
                ParentId = x.ParentId,
                SystemCode = x.SystemCode,
                BusinessSystemCode = x.BusinessSystemCode,
                Code = x.Code,
                PermissionCode = x.PermissionCode,
                Name = x.Name,
                Route = x.Route,
                Component = x.Component,
                Icon = x.Icon,
                Sort = x.Sort,
                Visible = x.Visible,
                Enabled = x.Enabled
            });

        var roots = new List<MenuTreeDto>();
        foreach (var node in nodes.Values.OrderBy(x => x.Sort))
        {
            if (node.ParentId.HasValue && nodes.TryGetValue(node.ParentId.Value, out var parent))
            {
                parent.Children.Add(node);
            }
            else
            {
                roots.Add(node);
            }
        }

        return roots;
    }

    private static string NormalizeRequiredBusinessSystemCode(string? businessSystemCode)
    {
        var code = businessSystemCode?.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(code)) throw new UserFriendlyException("业务系统编码不能为空。");
        return code;
    }

    private static string? NormalizeOptionalBusinessSystemCode(string? businessSystemCode) =>
        string.IsNullOrWhiteSpace(businessSystemCode) ? null : businessSystemCode.Trim().ToLowerInvariant();

    private static string NormalizePermissionCode(string? permissionCode, string menuCode) =>
        string.IsNullOrWhiteSpace(permissionCode) ? menuCode.Trim() : permissionCode.Trim();
}

