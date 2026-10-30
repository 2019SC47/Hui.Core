using Hui.Core.System.Entities;
using Hui.Core.System.Security;
using SqlSugar;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Authorization;

public sealed class UserPermissionService(ISqlSugarClient db) : ITransientDependency
{
    public Task<bool> IsAdministratorAsync(Guid userId) =>
        db.Queryable<SUserRole, SRole, SRoleFixed, SFixedRole>((userRole, role, roleFixed, fixedRole) =>
                userRole.RoleId == role.Id &&
                role.Id == roleFixed.RoleId &&
                roleFixed.FixedRoleId == fixedRole.Id)
            .Where((userRole, role, roleFixed, fixedRole) =>
                userRole.UserId == userId &&
                role.Enabled &&
                fixedRole.Code == FixedRoleCodes.Administrator)
            .AnyAsync();

    public Task<bool> HasAdministratorUserAsync() =>
        db.Queryable<SUserRole, SRole, SRoleFixed, SFixedRole>((userRole, role, roleFixed, fixedRole) =>
                userRole.RoleId == role.Id &&
                role.Id == roleFixed.RoleId &&
                roleFixed.FixedRoleId == fixedRole.Id)
            .Where((userRole, role, roleFixed, fixedRole) =>
                role.Enabled && fixedRole.Code == FixedRoleCodes.Administrator)
            .AnyAsync();

    public async Task<List<string>> GetPermissionCodesAsync(Guid userId)
    {
        if (await IsAdministratorAsync(userId))
        {
            return ["*"];
        }

        return await db.Queryable<SUserRole, SRole, SRolePerm>((userRole, role, permission) =>
                userRole.RoleId == role.Id && role.Id == permission.RoleId)
            .Where((userRole, role, permission) => userRole.UserId == userId && role.Enabled)
            .OrderBy((userRole, role, permission) => permission.PermCode)
            .Select((userRole, role, permission) => permission.PermCode)
            .Distinct()
            .ToListAsync();
    }

    public async Task<bool> HasPermissionCodeAsync(Guid userId, string permissionCode)
    {
        if (await IsAdministratorAsync(userId)) return true;

        return await db.Queryable<SUserRole, SRole, SRolePerm>((userRole, role, permission) =>
                userRole.RoleId == role.Id && role.Id == permission.RoleId)
            .Where((userRole, role, permission) =>
                userRole.UserId == userId &&
                role.Enabled &&
                permission.PermCode == permissionCode)
            .AnyAsync();
    }

    public async Task<bool> HasAnyPermissionCodeAsync(Guid userId, IReadOnlyCollection<string> permissionCodes)
    {
        if (permissionCodes.Count == 0) return false;
        if (await IsAdministratorAsync(userId)) return true;

        return await db.Queryable<SUserRole, SRole, SRolePerm>((userRole, role, permission) =>
                userRole.RoleId == role.Id && role.Id == permission.RoleId)
            .Where((userRole, role, permission) =>
                userRole.UserId == userId &&
                role.Enabled &&
                permissionCodes.Contains(permission.PermCode))
            .AnyAsync();
    }


    public async Task<bool> HasApiPermissionAsync(Guid userId, string httpMethod, string route)
    {
        if (await IsAdministratorAsync(userId))
        {
            return true;
        }

        var apiAction = await db.Queryable<SApiAction>()
            .Where(x => x.Enabled && x.HttpMethod == httpMethod && x.Url == route)
            .Select(x => new { x.PermissionCode })
            .FirstAsync();
        if (apiAction == null || string.IsNullOrWhiteSpace(apiAction.PermissionCode))
        {
            return false;
        }

        return await db.Queryable<SUserRole, SRole, SRolePerm>((userRole, role, permission) =>
                userRole.RoleId == role.Id && role.Id == permission.RoleId)
            .Where((userRole, role, permission) =>
                userRole.UserId == userId &&
                role.Enabled &&
                permission.PermCode == apiAction.PermissionCode)
            .AnyAsync();
    }
}
