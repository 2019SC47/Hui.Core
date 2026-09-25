using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Departments;

public sealed class DepartmentService(ISqlSugarClient db) : ITransientDependency
{
    public Task<List<DepartmentDto>> GetListAsync(Guid? orgId) => db.Queryable<SDepartment>()
        .WhereIF(orgId.HasValue, x => x.OrgId == orgId)
        .OrderBy(x => x.Sort)
        .Select(x => new DepartmentDto
        {
            Id = x.Id,
            OrgId = x.OrgId,
            ParentId = x.ParentId,
            Code = x.Code,
            Name = x.Name,
            Sort = x.Sort,
            Enabled = x.Enabled,
            Remark = x.Remark
        }).ToListAsync();

    public async Task<Guid> SaveAsync(SaveDepartmentInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        if (!await db.Queryable<SOrg>().AnyAsync(x => x.Id == input.OrgId && x.Enabled))
            throw new UserFriendlyException("组织不存在或已禁用。");

        if (input.ParentId == id)
            throw new UserFriendlyException("部门不能选择自己作为父级。");

        if (input.ParentId.HasValue)
        {
            var parent = await db.Queryable<SDepartment>().Where(x => x.Id == input.ParentId.Value).FirstAsync();
            if (parent == null || parent.OrgId != input.OrgId)
                throw new UserFriendlyException("父部门必须属于同一组织。");

            if (input.Id.HasValue && await IsDescendantAsync(id, input.ParentId.Value))
                throw new UserFriendlyException("不能把部门移动到自己的下级部门。");
        }

        if (await db.Queryable<SDepartment>().AnyAsync(x => x.Id != id && x.OrgId == input.OrgId && x.Code == input.Code))
            throw new UserFriendlyException("当前组织下部门编码已存在。");

        var now = DateTime.UtcNow;
        var entity = await db.Queryable<SDepartment>().Where(x => x.Id == id).FirstAsync();
        if (entity == null)
            entity = new SDepartment { Id = id, CreatedAt = now };

        entity.OrgId = input.OrgId;
        entity.ParentId = input.ParentId;
        entity.Code = input.Code.Trim();
        entity.Name = input.Name.Trim();
        entity.Sort = input.Sort;
        entity.Enabled = input.Enabled;
        entity.Remark = input.Remark;
        entity.UpdatedAt = input.Id.HasValue ? now : null;

        if (input.Id.HasValue) await db.Updateable(entity).ExecuteCommandAsync();
        else await db.Insertable(entity).ExecuteCommandAsync();
        return id;
    }

    public async Task DeleteAsync(Guid id)
    {
        if (await db.Queryable<SDepartment>().AnyAsync(x => x.ParentId == id))
            throw new UserFriendlyException("请先删除子部门。");
        if (await db.Queryable<SEmployee>().AnyAsync(x => x.DeptId == id || x.TopDeptId == id))
            throw new UserFriendlyException("部门下仍有员工，不能删除。");
        await db.Deleteable<SDepartment>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public async Task<Guid> GetTopDepartmentIdAsync(Guid orgId, Guid deptId)
    {
        var departments = await db.Queryable<SDepartment>().Where(x => x.OrgId == orgId).ToListAsync();
        var map = departments.ToDictionary(x => x.Id);
        if (!map.TryGetValue(deptId, out var current))
            throw new UserFriendlyException("当前部门不存在或不属于所选组织。");

        var visited = new HashSet<Guid>();
        while (current.ParentId.HasValue)
        {
            if (!visited.Add(current.Id)) throw new UserFriendlyException("部门层级存在循环。");
            if (!map.TryGetValue(current.ParentId.Value, out var parent))
                throw new UserFriendlyException("部门父级数据不完整。");
            current = parent;
        }
        return current.Id;
    }

    private async Task<bool> IsDescendantAsync(Guid rootId, Guid candidateId)
    {
        var rows = await db.Queryable<SDepartment>().ToListAsync();
        var current = rows.FirstOrDefault(x => x.Id == candidateId);
        var visited = new HashSet<Guid>();
        while (current?.ParentId != null)
        {
            if (current.ParentId == rootId) return true;
            if (!visited.Add(current.Id)) return true;
            current = rows.FirstOrDefault(x => x.Id == current.ParentId.Value);
        }
        return false;
    }
}
