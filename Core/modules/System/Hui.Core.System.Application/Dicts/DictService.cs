using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Dicts;

public sealed class DictService(ISqlSugarClient db) : ITransientDependency
{
    public Task<List<DictTypeDto>> GetTypesAsync() => db.Queryable<SDictType>()
        .OrderBy(x => x.Sort).Select(x => new DictTypeDto
        {
            Id = x.Id, Code = x.Code, Name = x.Name, Description = x.Description, Sort = x.Sort, Enabled = x.Enabled
        }).ToListAsync();

    public Task<List<DictItemDto>> GetItemsAsync(Guid typeId) => db.Queryable<SDictItem>()
        .Where(x => x.TypeId == typeId).OrderBy(x => x.Sort).Select(x => new DictItemDto
        {
            Id = x.Id, TypeId = x.TypeId, Key = x.Key, Value = x.Value,
            Description = x.Description, Sort = x.Sort, Enabled = x.Enabled
        }).ToListAsync();

    public async Task<Guid> SaveTypeAsync(SaveDictTypeInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<SDictType>().Where(x => x.Id != id && x.Code == input.Code).AnyAsync())
            throw new UserFriendlyException("字典编码已存在。");
        var now = DateTime.UtcNow;
        var entity = await db.Queryable<SDictType>().Where(x => x.Id == id).FirstAsync() ?? new SDictType { Id = id, CreatedAt = now };
        entity.Code = input.Code.Trim(); entity.Name = input.Name.Trim(); entity.Description = input.Description;
        entity.Sort = input.Sort; entity.Enabled = input.Enabled; entity.UpdatedAt = input.Id.HasValue ? now : null;
        if (input.Id.HasValue) await db.Updateable(entity).ExecuteCommandAsync(); else await db.Insertable(entity).ExecuteCommandAsync();
        return id;
    }

    public async Task<Guid> SaveItemAsync(SaveDictItemInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<SDictItem>().Where(x => x.Id != id && x.TypeId == input.TypeId && x.Key == input.Key).AnyAsync())
            throw new UserFriendlyException("当前字典中已存在相同 Key。");
        var now = DateTime.UtcNow;
        var entity = await db.Queryable<SDictItem>().Where(x => x.Id == id).FirstAsync() ?? new SDictItem { Id = id, CreatedAt = now };
        entity.TypeId = input.TypeId; entity.Key = input.Key.Trim(); entity.Value = input.Value;
        entity.Description = input.Description; entity.Sort = input.Sort; entity.Enabled = input.Enabled;
        entity.UpdatedAt = input.Id.HasValue ? now : null;
        if (input.Id.HasValue) await db.Updateable(entity).ExecuteCommandAsync(); else await db.Insertable(entity).ExecuteCommandAsync();
        return id;
    }

    public async Task DeleteTypeAsync(Guid id)
    {
        if (await db.Queryable<SDictItem>().Where(x => x.TypeId == id).AnyAsync())
            throw new UserFriendlyException("请先删除字典项。");
        await db.Deleteable<SDictType>().Where(x => x.Id == id).ExecuteCommandAsync();
    }

    public Task DeleteItemAsync(Guid id) => db.Deleteable<SDictItem>().Where(x => x.Id == id).ExecuteCommandAsync();
}

