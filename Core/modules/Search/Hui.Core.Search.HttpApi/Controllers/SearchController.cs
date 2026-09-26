using System.ComponentModel.DataAnnotations;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Search.Controllers;

[ApiController]
[Route("api/v1/search")]
public class SearchController(SearchService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<SearchItemDto>> SearchAsync([FromQuery] SearchQuery input) =>
        service.SearchAsync(input, TryGetUserId());

    [Authorize]
    [HttpGet("history")]
    public Task<List<SearchHistoryDto>> GetHistoryAsync([Range(1, 50)] int limit = 20) =>
        service.GetHistoryAsync(GetUserId(), limit);

    [Authorize]
    [HttpDelete("history")]
    public Task ClearHistoryAsync() => service.ClearHistoryAsync(GetUserId());

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
