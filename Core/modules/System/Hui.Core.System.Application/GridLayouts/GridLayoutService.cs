using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.System.Security;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.Authorization;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.GridLayouts;

public sealed class GridLayoutService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    private const int MaxPersonalLayouts = 5;
    private const string DefaultSceneKey = "DEFAULT";
    private const string AllRoleKey = "*";

    public async Task<GridLayoutContextDto> GetContextAsync(Guid userId, string menuCode, string? systemCode = null, string? businessSystemCode = null)
    {
        var scope = await ResolveScopeAsync(systemCode, businessSystemCode, menuCode, null, null);
        var isLayoutAdmin = await IsLayoutAdminAsync(userId);
        var layouts = await db.Queryable<SGridLayout>()
            .Where(x => x.SystemCode == scope.SystemCode && x.BusinessSystemCode == scope.BusinessSystemCode &&
                        x.MenuCode == scope.MenuCode && (x.UserId == userId || x.ScopeType == "P"))
            .OrderByDescending(x => x.UpdatedAt)
            .ToListAsync();

        var preferreds = await db.Queryable<SGridLayoutPreferred>()
            .Where(x => x.UserId == userId && x.SystemCode == scope.SystemCode &&
                        x.BusinessSystemCode == scope.BusinessSystemCode && x.MenuCode == scope.MenuCode)
            .ToListAsync();

        var userRoleKeys = await db.Queryable<SUserRole, SRole>((userRole, role) => userRole.RoleId == role.Id)
            .Where((userRole, role) => userRole.UserId == userId && role.Enabled)
            .Select((userRole, role) => role.Id.ToString())
            .ToListAsync();
        userRoleKeys.Add(AllRoleKey);

        var perms = await db.Queryable<SGridColumnPerm>()
            .Where(x => x.SystemCode == scope.SystemCode && x.BusinessSystemCode == scope.BusinessSystemCode &&
                        x.MenuCode == scope.MenuCode && userRoleKeys.Contains(x.RoleKey))
            .ToListAsync();

        return new GridLayoutContextDto
        {
            IsLayoutAdmin = isLayoutAdmin,
            Layouts = layouts.Select(x => new GridLayoutItemDto
            {
                GridKey = x.GridKey,
                SceneKey = x.SceneKey,
                LayoutCode = x.Id,
                LayoutName = x.LayoutName,
                ScopeType = x.ScopeType,
                LayoutJson = x.LayoutJson,
                OwnerUserId = x.UserId,
                IsOwner = x.UserId == userId
            }).ToList(),
            Preferreds = preferreds.Select(x => new GridLayoutPointerDto
            {
                GridKey = x.GridKey,
                SceneKey = x.SceneKey,
                LayoutCode = x.LayoutId
            }).ToList(),
            PublicDefaults = layouts.Where(x => x.ScopeType == "P" && x.IsPublicDefault)
                .Select(x => new GridLayoutPointerDto
                {
                    GridKey = x.GridKey,
                    SceneKey = x.SceneKey,
                    LayoutCode = x.Id
                }).ToList(),
            ColumnPerms = perms.Select(ToPermDto).ToList()
        };
    }

    public async Task<Guid> CreateAsync(Guid userId, CreateGridLayoutInput input)
    {
        var scope = await ResolveScopeAsync(input.SystemCode, input.BusinessSystemCode, input.MenuCode, input.GridKey, input.SceneKey);
        var layoutName = NormalizeRequired(input.LayoutName, "布局名称不能为空。");
        var scopeType = string.Equals(input.ScopeType, "P", StringComparison.OrdinalIgnoreCase) ? "P" : "U";
        ValidateLayoutJson(input.LayoutJson);

        if (scopeType == "P" && !await IsLayoutAdminAsync(userId))
            throw new AbpAuthorizationException("仅布局管理员可保存管理员方案。");

        if (scopeType == "U")
        {
            var count = await db.Queryable<SGridLayout>()
                .Where(x => x.UserId == userId && x.SystemCode == scope.SystemCode &&
                            x.BusinessSystemCode == scope.BusinessSystemCode && x.MenuCode == scope.MenuCode &&
                            x.GridKey == scope.GridKey && x.SceneKey == scope.SceneKey && x.ScopeType == "U")
                .CountAsync();
            if (count >= MaxPersonalLayouts)
                throw new UserFriendlyException($"个人布局方案最多保存 {MaxPersonalLayouts} 套，请先删除不需要的方案。");
        }

        if (await HasDuplicateNameAsync(userId, null, scope, layoutName, scopeType))
            throw new UserFriendlyException("同名布局已存在，请换个名称。");

        var now = DateTime.UtcNow;
        var id = IdGenerator.New();
        await db.Insertable(new SGridLayout
        {
            Id = id,
            UserId = userId,
            SystemCode = scope.SystemCode,
            BusinessSystemCode = scope.BusinessSystemCode,
            MenuCode = scope.MenuCode,
            GridKey = scope.GridKey,
            SceneKey = scope.SceneKey,
            LayoutName = layoutName,
            ScopeType = scopeType,
            LayoutJson = input.LayoutJson,
            IsPublicDefault = false,
            CreatedAt = now,
            UpdatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public async Task UpdateAsync(Guid userId, Guid layoutId, UpdateGridLayoutInput input)
    {
        var row = await GetWritableLayoutAsync(userId, layoutId);
        var newName = input.LayoutName == null ? row.LayoutName : NormalizeRequired(input.LayoutName, "布局名称不能为空。");
        if (input.LayoutJson != null) ValidateLayoutJson(input.LayoutJson);

        if (newName != row.LayoutName &&
            await HasDuplicateNameAsync(row.UserId, row.Id,
                (row.SystemCode, row.BusinessSystemCode, row.MenuCode, row.GridKey, row.SceneKey), newName, row.ScopeType))
            throw new UserFriendlyException("同名布局已存在，请换个名称。");

        await db.Updateable<SGridLayout>()
            .SetColumns(x => new SGridLayout
            {
                LayoutName = newName,
                LayoutJson = input.LayoutJson ?? row.LayoutJson,
                UpdatedAt = DateTime.UtcNow
            })
            .Where(x => x.Id == row.Id)
            .ExecuteCommandAsync();
    }

    public async Task DeleteAsync(Guid userId, Guid layoutId)
    {
        var row = await GetWritableLayoutAsync(userId, layoutId);
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<SGridLayoutPreferred>().Where(x => x.LayoutId == row.Id).ExecuteCommandAsync();
            await db.Deleteable<SGridLayout>().Where(x => x.Id == row.Id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task SetPreferredAsync(Guid userId, SetGridLayoutPointerInput input)
    {
        var scope = await ResolveScopeAsync(input.SystemCode, input.BusinessSystemCode, input.MenuCode, input.GridKey, input.SceneKey);
        var layout = await db.Queryable<SGridLayout>().Where(x => x.Id == input.LayoutCode).FirstAsync();
        if (layout == null) throw new UserFriendlyException("布局不存在或已被删除。");
        if (!MatchesScope(layout, scope)) throw new UserFriendlyException("布局与当前表格不匹配。");
        if (layout.ScopeType == "U" && layout.UserId != userId)
            throw new AbpAuthorizationException("不能使用其他用户的个人布局。");

        await db.Storageable(new SGridLayoutPreferred
        {
            UserId = userId,
            SystemCode = scope.SystemCode,
            BusinessSystemCode = scope.BusinessSystemCode,
            MenuCode = scope.MenuCode,
            GridKey = scope.GridKey,
            SceneKey = scope.SceneKey,
            LayoutId = layout.Id,
            UpdatedAt = DateTime.UtcNow
        }).WhereColumns(x => new { x.UserId, x.SystemCode, x.BusinessSystemCode, x.MenuCode, x.GridKey, x.SceneKey }).ExecuteCommandAsync();
    }

    public async Task ClearPreferredAsync(Guid userId, string menuCode, string gridKey, string? sceneKey, string? systemCode = null, string? businessSystemCode = null)
    {
        var scope = await ResolveScopeAsync(systemCode, businessSystemCode, menuCode, gridKey, sceneKey);
        await db.Deleteable<SGridLayoutPreferred>()
            .Where(x => x.UserId == userId && x.SystemCode == scope.SystemCode &&
                        x.BusinessSystemCode == scope.BusinessSystemCode && x.MenuCode == scope.MenuCode &&
                        x.GridKey == scope.GridKey && x.SceneKey == scope.SceneKey)
            .ExecuteCommandAsync();
    }

    public async Task SetPublicDefaultAsync(Guid userId, SetGridLayoutPointerInput input)
    {
        if (!await IsLayoutAdminAsync(userId))
            throw new AbpAuthorizationException("仅布局管理员可设置全局默认布局。");

        var scope = await ResolveScopeAsync(input.SystemCode, input.BusinessSystemCode, input.MenuCode, input.GridKey, input.SceneKey);
        var layout = await db.Queryable<SGridLayout>().Where(x => x.Id == input.LayoutCode).FirstAsync();
        if (layout == null) throw new UserFriendlyException("布局不存在或已被删除。");
        if (!MatchesScope(layout, scope)) throw new UserFriendlyException("布局与当前表格不匹配。");
        if (layout.ScopeType != "P") throw new UserFriendlyException("仅管理员方案可设为全局默认。");

        await unitOfWork.BeginAsync();
        try
        {
            await db.Updateable<SGridLayout>()
                .SetColumns(x => new SGridLayout { IsPublicDefault = false, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.SystemCode == scope.SystemCode && x.BusinessSystemCode == scope.BusinessSystemCode &&
                            x.MenuCode == scope.MenuCode && x.GridKey == scope.GridKey &&
                            x.SceneKey == scope.SceneKey && x.IsPublicDefault)
                .ExecuteCommandAsync();
            await db.Updateable<SGridLayout>()
                .SetColumns(x => new SGridLayout { IsPublicDefault = true, UpdatedAt = DateTime.UtcNow })
                .Where(x => x.Id == layout.Id)
                .ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task ClearPublicDefaultAsync(Guid userId, string menuCode, string gridKey, string? sceneKey, string? systemCode = null, string? businessSystemCode = null)
    {
        if (!await IsLayoutAdminAsync(userId))
            throw new AbpAuthorizationException("仅布局管理员可设置全局默认布局。");
        var scope = await ResolveScopeAsync(systemCode, businessSystemCode, menuCode, gridKey, sceneKey);
        await db.Updateable<SGridLayout>()
            .SetColumns(x => new SGridLayout { IsPublicDefault = false, UpdatedAt = DateTime.UtcNow })
            .Where(x => x.SystemCode == scope.SystemCode && x.BusinessSystemCode == scope.BusinessSystemCode &&
                        x.MenuCode == scope.MenuCode && x.GridKey == scope.GridKey &&
                        x.SceneKey == scope.SceneKey && x.IsPublicDefault)
            .ExecuteCommandAsync();
    }

    public async Task<GridColumnPermConfigDto> GetColumnPermsAsync(string menuCode, string gridKey, string? sceneKey, string? systemCode = null, string? businessSystemCode = null)
    {
        var scope = await ResolveScopeAsync(systemCode, businessSystemCode, menuCode, gridKey, sceneKey);
        var roles = await db.Queryable<SRole>()
            .Where(x => x.Enabled)
            .OrderBy(x => x.Name)
            .Select(x => new GridColumnPermRoleDto { RoleId = x.Id.ToString(), RoleName = x.Name })
            .ToListAsync();
        roles.Insert(0, new GridColumnPermRoleDto { RoleId = AllRoleKey, RoleName = "全部" });

        var perms = await db.Queryable<SGridColumnPerm>()
            .Where(x => x.SystemCode == scope.SystemCode && x.BusinessSystemCode == scope.BusinessSystemCode &&
                        x.MenuCode == scope.MenuCode && x.GridKey == scope.GridKey && x.SceneKey == scope.SceneKey)
            .ToListAsync();
        return new GridColumnPermConfigDto { Roles = roles, Perms = perms.Select(ToPermDto).ToList() };
    }

    public async Task SaveColumnPermsAsync(Guid userId, SaveGridColumnPermInput input)
    {
        if (!await IsLayoutAdminAsync(userId))
            throw new AbpAuthorizationException("仅布局管理员可维护列权限。");
        if (input.Rows.Count == 0) throw new UserFriendlyException("列权限内容不能为空。");

        var scope = await ResolveScopeAsync(input.SystemCode, input.BusinessSystemCode, input.MenuCode, input.GridKey, input.SceneKey);
        var rows = input.Rows.Select(x => new
        {
            RoleKey = NormalizeRequired(x.RoleId, "角色不能为空。"),
            ColumnId = NormalizeRequired(x.ColumnId, "列标识不能为空。"),
            x.CanView,
            x.CanEdit
        }).ToList();

        var roleKeys = rows.Select(x => x.RoleKey).Distinct().ToList();
        var roleIds = roleKeys.Where(x => x != AllRoleKey).Select(Guid.Parse).ToList();
        if (roleIds.Count > 0)
        {
            var validCount = await db.Queryable<SRole>().CountAsync(x => roleIds.Contains(x.Id) && x.Enabled);
            if (validCount != roleIds.Count) throw new UserFriendlyException("列权限包含无效角色。");
        }

        foreach (var group in rows.GroupBy(x => x.RoleKey))
        {
            if (!group.Any(x => x.CanView))
            {
                var roleName = group.Key == AllRoleKey ? "全部" :
                    await db.Queryable<SRole>().Where(x => x.Id == Guid.Parse(group.Key)).Select(x => x.Name).FirstAsync() ?? group.Key;
                throw new UserFriendlyException($"角色「{roleName}」没有可查看的列，至少需要保留一个。");
            }
        }

        var commonColumns = rows.Where(x => x.CanView)
            .GroupBy(x => x.ColumnId)
            .Where(x => x.Select(row => row.RoleKey).Distinct().Count() == roleKeys.Count)
            .Select(x => x.Key)
            .ToList();
        if (commonColumns.Count == 0)
            throw new UserFriendlyException("各角色必须共同保留至少一个可查看的列。");

        var now = DateTime.UtcNow;
        await unitOfWork.BeginAsync();
        try
        {
            await db.Deleteable<SGridColumnPerm>()
                .Where(x => x.SystemCode == scope.SystemCode && x.BusinessSystemCode == scope.BusinessSystemCode &&
                            x.MenuCode == scope.MenuCode && x.GridKey == scope.GridKey &&
                            x.SceneKey == scope.SceneKey && roleKeys.Contains(x.RoleKey))
                .ExecuteCommandAsync();
            var entities = rows.Select(x => new SGridColumnPerm
            {
                Id = IdGenerator.New(),
                SystemCode = scope.SystemCode,
                BusinessSystemCode = scope.BusinessSystemCode,
                MenuCode = scope.MenuCode,
                GridKey = scope.GridKey,
                SceneKey = scope.SceneKey,
                RoleKey = x.RoleKey,
                ColumnId = x.ColumnId,
                CanView = x.CanView,
                CanEdit = x.CanEdit,
                UpdatedAt = now
            }).ToList();
            await db.Insertable(entities).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    private async Task<SGridLayout> GetWritableLayoutAsync(Guid userId, Guid layoutId)
    {
        var row = await db.Queryable<SGridLayout>().Where(x => x.Id == layoutId).FirstAsync();
        if (row == null) throw new UserFriendlyException("布局不存在或已被删除。");
        if (row.ScopeType == "U" && row.UserId != userId)
            throw new AbpAuthorizationException("只能修改自己的个人布局。");
        if (row.ScopeType == "P" && !await IsLayoutAdminAsync(userId))
            throw new AbpAuthorizationException("仅布局管理员可维护管理员方案。");
        return row;
    }

    private async Task<bool> IsLayoutAdminAsync(Guid userId)
    {
        var fixedCodes = new[] { FixedRoleCodes.Administrator, FixedRoleCodes.LayoutAdministrator };
        return await db.Queryable<SUserRole, SRole, SRoleFixed, SFixedRole>((userRole, role, roleFixed, fixedRole) =>
                userRole.RoleId == role.Id && role.Id == roleFixed.RoleId && roleFixed.FixedRoleId == fixedRole.Id)
            .Where((userRole, role, roleFixed, fixedRole) => userRole.UserId == userId && role.Enabled && fixedCodes.Contains(fixedRole.Code))
            .AnyAsync();
    }

    private Task<bool> HasDuplicateNameAsync(
        Guid ownerUserId,
        Guid? excludeId,
        (string SystemCode, string BusinessSystemCode, string MenuCode, string GridKey, string SceneKey) scope,
        string layoutName,
        string scopeType)
    {
        return db.Queryable<SGridLayout>()
            .Where(x => x.Id != excludeId && x.SystemCode == scope.SystemCode &&
                        x.BusinessSystemCode == scope.BusinessSystemCode && x.MenuCode == scope.MenuCode &&
                        x.GridKey == scope.GridKey && x.SceneKey == scope.SceneKey &&
                        x.LayoutName == layoutName && x.ScopeType == scopeType)
            .WhereIF(scopeType == "U", x => x.UserId == ownerUserId)
            .AnyAsync();
    }

    private static void ValidateLayoutJson(string json)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            if (!root.TryGetProperty("schemaVersion", out var version) || version.GetInt32() != 1 ||
                !root.TryGetProperty("columns", out var columns) || columns.ValueKind != JsonValueKind.Array)
                throw new UserFriendlyException("布局内容格式不正确。");
            if (!columns.EnumerateArray().Any(x => x.TryGetProperty("hidden", out var hidden) && hidden.ValueKind == JsonValueKind.False))
                throw new UserFriendlyException("至少保留一个可见数据列。");
        }
        catch (UserFriendlyException)
        {
            throw;
        }
        catch
        {
            throw new UserFriendlyException("布局内容格式不正确。");
        }
    }

    private static GridColumnPermDto ToPermDto(SGridColumnPerm row) => new()
    {
        GridKey = row.GridKey,
        SceneKey = row.SceneKey,
        RoleId = row.RoleKey,
        ColumnId = row.ColumnId,
        CanView = row.CanView,
        CanEdit = row.CanEdit
    };

    private async Task<(string SystemCode, string BusinessSystemCode, string MenuCode, string GridKey, string SceneKey)> ResolveScopeAsync(
        string? systemCode,
        string? businessSystemCode,
        string menuCode,
        string? gridKey,
        string? sceneKey)
    {
        var normalizedMenuCode = NormalizeRequired(menuCode, "菜单编码不能为空。");
        var normalizedGridKey = gridKey == null ? string.Empty : NormalizeRequired(gridKey, "表格键不能为空。");
        var normalizedSceneKey = NormalizeSceneKey(sceneKey);
        var normalizedSystemCode = string.IsNullOrWhiteSpace(systemCode) ? null : systemCode.Trim().ToLowerInvariant();
        var normalizedBusinessCode = string.IsNullOrWhiteSpace(businessSystemCode) ? null : businessSystemCode.Trim().ToLowerInvariant();

        if (normalizedSystemCode != null && normalizedBusinessCode != null)
        {
            return (normalizedSystemCode, normalizedBusinessCode, normalizedMenuCode, normalizedGridKey, normalizedSceneKey);
        }

        var menus = await db.Queryable<SMenu>()
            .Where(x => x.Code == normalizedMenuCode)
            .WhereIF(normalizedSystemCode != null, x => x.SystemCode == normalizedSystemCode)
            .WhereIF(normalizedBusinessCode != null, x => x.BusinessSystemCode == normalizedBusinessCode)
            .Select(x => new { x.SystemCode, x.BusinessSystemCode })
            .ToListAsync();

        var resolved = menus
            .Select(x => (x.SystemCode, x.BusinessSystemCode))
            .Distinct()
            .ToList();
        if (resolved.Count == 1)
        {
            return (resolved[0].SystemCode, resolved[0].BusinessSystemCode, normalizedMenuCode, normalizedGridKey, normalizedSceneKey);
        }

        throw new UserFriendlyException("当前菜单存在多个客户端或业务系统，请传入 systemCode 和 businessSystemCode。");
    }

    private static bool MatchesScope(
        SGridLayout row,
        (string SystemCode, string BusinessSystemCode, string MenuCode, string GridKey, string SceneKey) scope) =>
        row.SystemCode == scope.SystemCode && row.BusinessSystemCode == scope.BusinessSystemCode &&
        row.MenuCode == scope.MenuCode && row.GridKey == scope.GridKey && row.SceneKey == scope.SceneKey;

    private static string NormalizeSceneKey(string? sceneKey) =>
        string.IsNullOrWhiteSpace(sceneKey) ? DefaultSceneKey : sceneKey.Trim();

    private static string NormalizeRequired(string? value, string message)
    {
        var normalized = value?.Trim();
        if (string.IsNullOrWhiteSpace(normalized)) throw new UserFriendlyException(message);
        return normalized;
    }
}
