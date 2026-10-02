using System.ComponentModel.DataAnnotations;
using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Search.Controllers;

[ApiController]
[Route("api/v1/search")]
public class SearchController(SearchService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<SearchItemDto>>> SearchAsync([FromQuery] SearchQuery input) =>
        SuccessAsync(service.SearchAsync(input, TryGetUserId()));

    [Authorize]
    [HttpGet("history")]
    public Task<ApiResponse<List<SearchHistoryDto>>> GetHistoryAsync([Range(1, 50)] int limit = 20) =>
        SuccessAsync(service.GetHistoryAsync(GetUserId(), limit));

    [Authorize]
    [HttpDelete("history")]
    public Task<ApiResponse<object?>> ClearHistoryAsync() => SuccessAsync(service.ClearHistoryAsync(GetUserId()));

    [HttpGet("hot")]
    public Task<ApiResponse<List<HotSearchDto>>> GetHotAsync([Range(1, 20)] int limit = 10) => SuccessAsync(service.GetHotAsync(limit));

    [HttpGet("suggestions")]
    public Task<ApiResponse<List<string>>> GetSuggestionsAsync([FromQuery, Required, StringLength(100)] string keyword, [Range(1, 20)] int limit = 10) =>
        SuccessAsync(service.GetSuggestionsAsync(keyword, limit));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
