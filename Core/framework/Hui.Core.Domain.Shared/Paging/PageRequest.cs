using System.ComponentModel.DataAnnotations;

namespace Hui.Core.Paging;

public class PageRequest
{
    [Range(1, int.MaxValue)]
    public int PageIndex { get; set; } = 1;

    [Range(1, 1000)]
    public int PageSize { get; set; } = 20;
}

