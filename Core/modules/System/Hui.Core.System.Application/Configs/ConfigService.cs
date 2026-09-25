using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.Configs;

public sealed class ConfigService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<string?> GetValueAsync(string key, string? defaultValue = null)
    {
        var normalized = key.Trim();
        if (string.IsNullOrWhiteSpace(normalized)) return defaultValue;

        var value = await db.Queryable<SConfig>()
            .Where(x => x.ConfigKey == normalized && x.Enabled)
            .Select(x => x.ConfigValue)
            .FirstAsync();
        return string.IsNullOrWhiteSpace(value) ? defaultValue : value.Trim();
    }

    public async Task<int> GetIntAsync(string key, int defaultValue, int minValue, int maxValue)
    {
        var value = await GetValueAsync(key);
        return int.TryParse(value, out var parsed) && parsed >= minValue && parsed <= maxValue
            ? parsed
            : defaultValue;
    }

    public async Task<long> GetLongAsync(string key, long defaultValue, long minValue, long maxValue)
    {
        var value = await GetValueAsync(key);
        return long.TryParse(value, out var parsed) && parsed >= minValue && parsed <= maxValue
            ? parsed
            : defaultValue;
    }

    public Task<List<ConfigDto>> GetListAsync(string? groupCode = null) => db.Queryable<SConfig>()
        .WhereIF(!string.IsNullOrWhiteSpace(groupCode), x => x.GroupCode == groupCode)
        .OrderBy(x => x.GroupCode)
        .OrderBy(x => x.ConfigKey)
        .Select(x => new ConfigDto
        {
            Id = x.Id,
            ConfigKey = x.ConfigKey,
            ConfigValue = x.ConfigValue,
            GroupCode = x.GroupCode,
            Description = x.Description,
            IsPublic = x.IsPublic,
            Enabled = x.Enabled
        }).ToListAsync();

    public async Task<Dictionary<string, string?>> GetPublicAsync(string? groupCode = null)
    {
        var rows = await db.Queryable<SConfig>()
            .Where(x => x.Enabled && x.IsPublic)
            .WhereIF(!string.IsNullOrWhiteSpace(groupCode), x => x.GroupCode == groupCode)
            .Select(x => new { x.ConfigKey, x.ConfigValue })
            .ToListAsync();
        return rows.ToDictionary(x => x.ConfigKey, x => x.ConfigValue);
    }

    public async Task<Guid> SaveAsync(SaveConfigInput input)
    {
        var key = input.ConfigKey.Trim();
        if (string.IsNullOrWhiteSpace(key)) throw new UserFriendlyException("配置 Key 不能为空。");

        var id = input.Id ?? IdGenerator.New();
        if (await db.Queryable<SConfig>().AnyAsync(x => x.Id != id && x.ConfigKey == key))
            throw new UserFriendlyException("配置 Key 已存在。");

        var now = DateTime.UtcNow;
        var entity = await db.Queryable<SConfig>().Where(x => x.Id == id).FirstAsync() ?? new SConfig
        {
            Id = id,
            CreatedAt = now
        };
        entity.ConfigKey = key;
        entity.ConfigValue = input.ConfigValue;
        entity.GroupCode = string.IsNullOrWhiteSpace(input.GroupCode) ? null : input.GroupCode.Trim();
        entity.Description = input.Description;
        entity.IsPublic = input.IsPublic;
        entity.Enabled = input.Enabled;
        entity.UpdatedAt = input.Id.HasValue ? now : null;

        if (input.Id.HasValue) await db.Updateable(entity).ExecuteCommandAsync();
        else await db.Insertable(entity).ExecuteCommandAsync();
        return id;
    }

    public Task DeleteAsync(Guid id) => db.Deleteable<SConfig>().Where(x => x.Id == id).ExecuteCommandAsync();
}
