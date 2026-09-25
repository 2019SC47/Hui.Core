using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Blacklists;

public sealed class BlacklistService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<PageResult<BlacklistDto>> GetListAsync(BlacklistQuery input)
    {
        var query = db.Queryable<SBlacklist>()
            .WhereIF(!string.IsNullOrWhiteSpace(input.Type), x => x.Type == input.Type)
            .WhereIF(input.Enabled.HasValue, x => x.Enabled == input.Enabled)
            .OrderBy(x => x.CreatedAt, OrderByType.Desc)
            .Select(x => new BlacklistDto
            {
                Id = x.Id,
                Type = x.Type,
                UserId = x.UserId,
                Value = x.Value,
                Reason = x.Reason,
                ExpiresAt = x.ExpiresAt,
                Enabled = x.Enabled,
                CreatedAt = x.CreatedAt
            });
        RefAsync<int> total = 0;
        var items = await query.ToPageListAsync(input.PageIndex, input.PageSize, total);
        return new PageResult<BlacklistDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveAsync(SaveBlacklistInput input)
    {
        var type = input.Type.Trim().ToLowerInvariant();
        if (type is not BlacklistTypes.User and not BlacklistTypes.Ip and not BlacklistTypes.Device)
            throw new UserFriendlyException("不支持的黑名单类型。");

        if (type == BlacklistTypes.User)
        {
            if (!input.UserId.HasValue || !await db.Queryable<SUser>().AnyAsync(x => x.Id == input.UserId.Value))
                throw new UserFriendlyException("用户不存在。");
        }
        else if (string.IsNullOrWhiteSpace(input.Value))
        {
            throw new UserFriendlyException("黑名单值不能为空。");
        }

        var id = input.Id ?? IdGenerator.New();
        var value = string.IsNullOrWhiteSpace(input.Value) ? null : input.Value.Trim();
        var duplicate = type == BlacklistTypes.User
            ? await db.Queryable<SBlacklist>().AnyAsync(x => x.Id != id && x.Type == type && x.UserId == input.UserId)
            : await db.Queryable<SBlacklist>().AnyAsync(x => x.Id != id && x.Type == type && x.Value == value);
        if (duplicate) throw new UserFriendlyException("相同黑名单记录已存在。");

        var now = DateTime.UtcNow;
        var entity = await db.Queryable<SBlacklist>().Where(x => x.Id == id).FirstAsync() ?? new SBlacklist
        {
            Id = id,
            CreatedAt = now
        };
        entity.Type = type;
        entity.UserId = type == BlacklistTypes.User ? input.UserId : null;
        entity.Value = type == BlacklistTypes.User ? null : value;
        entity.Reason = input.Reason;
        entity.ExpiresAt = input.ExpiresAt;
        entity.Enabled = input.Enabled;
        entity.UpdatedAt = input.Id.HasValue ? now : null;

        if (input.Id.HasValue) await db.Updateable(entity).ExecuteCommandAsync();
        else await db.Insertable(entity).ExecuteCommandAsync();
        return id;
    }

    public Task DeleteAsync(Guid id) => db.Deleteable<SBlacklist>().Where(x => x.Id == id).ExecuteCommandAsync();

    public Task<bool> IsUserBlockedAsync(Guid userId)
    {
        var now = DateTime.UtcNow;
        return db.Queryable<SBlacklist>().AnyAsync(x =>
            x.Type == BlacklistTypes.User && x.UserId == userId && x.Enabled &&
            (!x.ExpiresAt.HasValue || x.ExpiresAt > now));
    }

    public Task<bool> IsIpBlockedAsync(string ip)
    {
        var value = ip.Trim();
        if (string.IsNullOrWhiteSpace(value)) return Task.FromResult(false);
        var now = DateTime.UtcNow;
        return db.Queryable<SBlacklist>().AnyAsync(x =>
            x.Type == BlacklistTypes.Ip && x.Value == value && x.Enabled &&
            (!x.ExpiresAt.HasValue || x.ExpiresAt > now));
    }
}
