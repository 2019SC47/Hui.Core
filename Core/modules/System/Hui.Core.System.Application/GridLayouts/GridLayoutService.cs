using System.Text.Json;
using Hui.Core.Identifiers;
using Hui.Core.System.Entities;
using SqlSugar;
using Volo.Abp;
using Volo.Abp.DependencyInjection;

namespace Hui.Core.System.GridLayouts;

public sealed class GridLayoutService(ISqlSugarClient db) : ITransientDependency
{
    public async Task<List<GridLayoutDto>> GetListAsync(Guid userId, string menuCode, string? layoutKey)
    {
        menuCode = NormalizeKey(menuCode, "菜单编码不能为空。");
        layoutKey = string.IsNullOrWhiteSpace(layoutKey) ? null : layoutKey.Trim();

        var rows = await db.Queryable<SGridLayout>()
            .Where(x => x.UserId == userId && x.MenuCode == menuCode)
            .WhereIF(layoutKey != null, x => x.LayoutKey == layoutKey)
            .OrderBy(x => x.LayoutKey)
            .ToListAsync();

        return rows.Select(x => new GridLayoutDto
        {
            Id = x.Id,
            MenuCode = x.MenuCode,
            LayoutKey = x.LayoutKey,
            Columns = JsonDocument.Parse(x.Columns).RootElement.Clone(),
            UpdatedAt = x.UpdatedAt
        }).ToList();
    }

    public async Task<Guid> SaveAsync(Guid userId, SaveGridLayoutInput input)
    {
        var menuCode = NormalizeKey(input.MenuCode, "菜单编码与表格键不能为空。");
        var layoutKey = NormalizeKey(input.LayoutKey, "菜单编码与表格键不能为空。");
        if (input.Columns.ValueKind != JsonValueKind.Array)
        {
            throw new UserFriendlyException("列布局内容格式不正确。");
        }

        var now = DateTime.UtcNow;
        var columns = input.Columns.GetRawText();
        var existingId = await db.Queryable<SGridLayout>()
            .Where(x => x.UserId == userId && x.MenuCode == menuCode && x.LayoutKey == layoutKey)
            .Select(x => x.Id)
            .FirstAsync();

        if (existingId != Guid.Empty)
        {
            await db.Updateable<SGridLayout>()
                .SetColumns(x => new SGridLayout { Columns = columns, UpdatedAt = now })
                .Where(x => x.Id == existingId)
                .ExecuteCommandAsync();
            return existingId;
        }

        var id = IdGenerator.New();
        await db.Insertable(new SGridLayout
        {
            Id = id,
            UserId = userId,
            MenuCode = menuCode,
            LayoutKey = layoutKey,
            Columns = columns,
            UpdatedAt = now
        }).ExecuteCommandAsync();
        return id;
    }

    public Task<int> DeleteAsync(Guid userId, string menuCode, string layoutKey)
    {
        menuCode = NormalizeKey(menuCode, "菜单编码与表格键不能为空。");
        layoutKey = NormalizeKey(layoutKey, "菜单编码与表格键不能为空。");
        return db.Deleteable<SGridLayout>()
            .Where(x => x.UserId == userId && x.MenuCode == menuCode && x.LayoutKey == layoutKey)
            .ExecuteCommandAsync();
    }

    private static string NormalizeKey(string value, string message)
    {
        var normalized = value?.Trim();
        if (string.IsNullOrWhiteSpace(normalized))
        {
            throw new UserFriendlyException(message);
        }
        return normalized;
    }
}
