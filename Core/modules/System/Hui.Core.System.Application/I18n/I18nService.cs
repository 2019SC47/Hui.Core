using Hui.Core.Identifiers;
using Hui.Core.Paging;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.I18n;

public sealed class I18nService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<Dictionary<string, string>> GetResourcesAsync(string systemCode, string language)
    {
        systemCode = NormalizeSystemCode(systemCode);
        language = NormalizeLanguage(language);

        var rows = await db.Queryable<SI18nResource>()
            .Where(x => x.Language == language && (x.SystemCode == "common" || x.SystemCode == systemCode))
            .ToListAsync();

        var result = rows
            .Where(x => x.SystemCode == "common")
            .GroupBy(x => x.ResourceKey)
            .ToDictionary(x => x.Key, x => x.Last().Value);

        foreach (var row in rows.Where(x => x.SystemCode == systemCode))
            result[row.ResourceKey] = row.Value;

        return result;
    }

    public async Task<I18nVersionDto> GetVersionAsync(string systemCode, string language)
    {
        systemCode = NormalizeSystemCode(systemCode);
        language = NormalizeLanguage(language);
        var rows = await db.Queryable<SI18nResource>()
            .Where(x => x.Language == language && (x.SystemCode == "common" || x.SystemCode == systemCode))
            .Select(x => new { x.CreatedAt, x.UpdatedAt })
            .ToListAsync();

        var latest = rows.Count == 0
            ? DateTime.UnixEpoch
            : rows.Max(x => x.UpdatedAt ?? x.CreatedAt);
        return new I18nVersionDto { Version = $"{rows.Count}-{latest.Ticks}" };
    }

    public async Task<PageResult<I18nResourceDto>> GetAdminListAsync(I18nResourceQuery input)
    {
        var query = db.Queryable<SI18nResource>()
            .WhereIF(!string.IsNullOrWhiteSpace(input.SystemCode), x => x.SystemCode == input.SystemCode)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Language), x => x.Language == input.Language)
            .WhereIF(!string.IsNullOrWhiteSpace(input.Keyword), x =>
                x.ResourceKey.Contains(input.Keyword!) || x.Value.Contains(input.Keyword!));

        RefAsync<int> total = 0;
        var rows = await query
            .OrderBy(x => x.SystemCode)
            .OrderBy(x => x.ResourceKey)
            .ToPageListAsync(input.PageIndex, input.PageSize, total);

        var items = rows.Select(x => new I18nResourceDto
        {
            Id = x.Id,
            SystemCode = x.SystemCode,
            ResourceKey = x.ResourceKey,
            Language = x.Language,
            Value = x.Value,
            UpdatedAt = x.UpdatedAt ?? x.CreatedAt
        }).ToList();
        return new PageResult<I18nResourceDto>(items, total.Value, input.PageIndex, input.PageSize);
    }

    public async Task<Guid> SaveAsync(SaveI18nResourceInput input)
    {
        var id = input.Id ?? IdGenerator.New();
        var systemCode = NormalizeSystemCode(input.SystemCode);
        var language = NormalizeLanguage(input.Language);
        var resourceKey = input.ResourceKey.Trim();
        if (string.IsNullOrWhiteSpace(resourceKey) || string.IsNullOrWhiteSpace(input.Value))
            throw new UserFriendlyException("资源 Key 和文本不能为空。");

        if (await db.Queryable<SI18nResource>().AnyAsync(x =>
            x.Id != id && x.SystemCode == systemCode && x.ResourceKey == resourceKey && x.Language == language))
            throw new UserFriendlyException("相同系统、语言和 Key 的资源已存在。");

        var now = DateTime.UtcNow;
        var entity = await db.Queryable<SI18nResource>().Where(x => x.Id == id).FirstAsync();
        if (entity == null) entity = new SI18nResource { Id = id, CreatedAt = now };
        entity.SystemCode = systemCode;
        entity.ResourceKey = resourceKey;
        entity.Language = language;
        entity.Value = input.Value.Trim();
        entity.UpdatedAt = input.Id.HasValue ? now : null;

        if (input.Id.HasValue) await db.Updateable(entity).ExecuteCommandAsync();
        else await db.Insertable(entity).ExecuteCommandAsync();
        return id;
    }

    public Task DeleteAsync(Guid id) => db.Deleteable<SI18nResource>().Where(x => x.Id == id).ExecuteCommandAsync();

    private static string NormalizeSystemCode(string systemCode)
    {
        var value = systemCode.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(value)) throw new UserFriendlyException("systemCode 不能为空。");
        return value;
    }

    private static string NormalizeLanguage(string language)
    {
        var value = language.Trim();
        if (string.IsNullOrWhiteSpace(value)) throw new UserFriendlyException("language 不能为空。");
        return value;
    }
}
