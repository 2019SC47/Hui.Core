namespace Hui.Core.Paging;

public sealed class PageResult<T>
{
    public PageResult(
        IReadOnlyList<T> items,
        long totalCount,
        int pageIndex,
        int pageSize)
    {
        Items = items;
        TotalCount = totalCount;
        PageIndex = pageIndex;
        PageSize = pageSize;
    }

    public IReadOnlyList<T> Items { get; }

    public long TotalCount { get; }

    public int PageIndex { get; }

    public int PageSize { get; }
}

