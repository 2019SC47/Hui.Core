using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using Hui.Core.UnitOfWork;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Roles;

public sealed class RoleService(ISqlSugarClient db, IUnitOfWork unitOfWork) : ITransientDependency
{
    public async Task<List<RoleDto>> GetListAsync()
    {
        var roles = await db.Queryable<SRole>().OrderBy(x => x.Name).Select(x => new RoleDto
        {
            Id = x.Id, Code = x.Code, Name = x.Name, Description = x.Description, Enabled = x.Enabled
        }).ToListAsync();

        if (roles.Count == 0) return roles;
        var ids = roles.Select(x => x.Id).ToList();
        var fixedRows = await db.Queryable<SRoleFixed>().Where(x => ids.Contains(x.RoleId)).ToListAsync();
        var permRows = await db.Queryable<SRolePerm>().Where(x => ids.Contains(x.RoleId)).ToListAsync();
        foreach (var role in roles)
        {
            role.FixedRoleIds = fixedRows.Where(x => x.RoleId == role.Id).Select(x => x.FixedRoleId).ToList();
            role.PermCodes = permRows.Where(x => x.RoleId == role.Id).Select(x => x.PermCode).ToList();
        }
        return roles;
    }

    public Task<List<FixedRoleDto>> GetFixedRolesAsync() => db.Queryable<SFixedRole>()
        .OrderBy(x => x.Name)
        .Select(x => new FixedRoleDto { Id = x.Id, Code = x.Code, Name = x.Name, Description = x.Description })
        .ToListAsync();

    public async Task<Guid> SaveAsync(SaveRoleInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<SRole>().Where(x => x.Id != id && x.Code == input.Code).AnyAsync())
            throw new UserFriendlyException("角色编码已存在。");

        await unitOfWork.BeginAsync();
        try
        {
            var now = DateTime.UtcNow;
            var role = await db.Queryable<SRole>().Where(x => x.Id == id).TranLock(DbLockType.Wait).FirstAsync();
            if (role == null) role = new SRole { Id = id, CreatedAt = now };
            role.Code = input.Code.Trim();
            role.Name = input.Name.Trim();
            role.Description = input.Description;
            role.Enabled = input.Enabled;
            role.UpdatedAt = input.Id.HasValue ? now : null;
            if (input.Id.HasValue) await db.Updateable(role).ExecuteCommandAsync();
            else await db.Insertable(role).ExecuteCommandAsync();

            await db.Deleteable<SRoleFixed>().Where(x => x.RoleId == id).ExecuteCommandAsync();
            var fixedRows = input.FixedRoleIds.Distinct().Select(x => new SRoleFixed { RoleId = id, FixedRoleId = x, CreatedAt = now }).ToList();
            if (fixedRows.Count > 0) await db.Insertable(fixedRows).ExecuteCommandAsync();

            await db.Deleteable<SRolePerm>().Where(x => x.RoleId == id).ExecuteCommandAsync();
            var perms = input.PermCodes.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct()
                .Select(x => new SRolePerm { RoleId = id, PermCode = x, CreatedAt = now }).ToList();
            if (perms.Count > 0) await db.Insertable(perms).ExecuteCommandAsync();

            await unitOfWork.CommitAsync();
            return id;
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }

    public async Task DeleteAsync(Guid id)
    {
        await unitOfWork.BeginAsync();
        try
        {
            await db.Queryable<SRole>().Where(x => x.Id == id).TranLock(DbLockType.Wait).FirstAsync();
            if (await db.Queryable<SUserRole>().Where(x => x.RoleId == id).AnyAsync())
                throw new UserFriendlyException("角色仍有关联用户，不能删除。");
            await db.Deleteable<SRoleFixed>().Where(x => x.RoleId == id).ExecuteCommandAsync();
            await db.Deleteable<SRolePerm>().Where(x => x.RoleId == id).ExecuteCommandAsync();
            await db.Deleteable<SRole>().Where(x => x.Id == id).ExecuteCommandAsync();
            await unitOfWork.CommitAsync();
        }
        catch
        {
            await unitOfWork.RollbackAsync();
            throw;
        }
    }
}

