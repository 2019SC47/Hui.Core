using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Orgs;

public sealed class OrgService(ISqlSugarClient db) : ITransientDependency
{
    public Task<List<OrgDto>> GetListAsync() => db.Queryable<SOrg>()
        .OrderBy(x => x.Sort)
        .Select(x => new OrgDto
        {
            Id = x.Id, ParentId = x.ParentId, Code = x.Code, Name = x.Name,
            Type = x.Type, Sort = x.Sort, Enabled = x.Enabled, Remark = x.Remark
        }).ToListAsync();

    public async Task<Guid> SaveAsync(SaveOrgInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        if (input.ParentId == id)
        {
            throw new UserFriendlyException("组织不能选择自己作为父级。");
        }
        if (input.Id.HasValue && input.ParentId.HasValue && await IsDescendantAsync(id, input.ParentId.Value))
        {
            throw new UserFriendlyException("不能把组织移动到自己的下级组织。");
        }

        if (await db.Queryable<SOrg>().Where(x => x.Id != id && x.Code == input.Code).AnyAsync())
        {
            throw new UserFriendlyException("组织编码已存在。");
        }

        var now = DateTime.UtcNow;
        var entity = await db.Queryable<SOrg>().Where(x => x.Id == id).FirstAsync();
        if (entity == null)
        {
            entity = new SOrg { Id = id, CreatedAt = now };
        }
        entity.ParentId = input.ParentId;
        entity.Code = input.Code.Trim();
        entity.Name = input.Name.Trim();
        entity.Type = input.Type;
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
        if (await db.Queryable<SOrg>().Where(x => x.ParentId == id).AnyAsync())
            throw new UserFriendlyException("请先删除子组织。");
        if (await db.Queryable<SUserOrg>().Where(x => x.OrgId == id).AnyAsync())
            throw new UserFriendlyException("组织下仍有关联用户，不能删除。");
        await db.Deleteable<SOrg>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    private async Task<bool> IsDescendantAsync(Guid rootId, Guid candidateId)
    {
        var rows = await db.Queryable<SOrg>()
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
}

