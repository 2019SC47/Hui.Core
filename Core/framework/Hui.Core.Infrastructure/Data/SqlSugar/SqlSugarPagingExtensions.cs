using Hui.Core.Paging;
using SqlSugar;

namespace Hui.Core.Infrastructure.Data.SqlSugar;

public static class SqlSugarPagingExtensions
{
    public static async Task<PageResult<T>> ToPagedResultAsync<T>(
        this ISugarQueryable<T> query,
        PageRequest request)
    {
        ArgumentNullException.ThrowIfNull(query);
        ArgumentNullException.ThrowIfNull(request);

        RefAsync<int> totalCount = 0;
        var items = await query.ToPageListAsync(request.PageIndex, request.PageSize, totalCount);

        return new PageResult<T>(items, totalCount.Value, request.PageIndex, request.PageSize);
    }
}

