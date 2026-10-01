using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Recommend.Controllers;

[ApiController]
[Route("api/v1/recommend")]
public class RecommendController(RecommendService service) : BaseApiController
{
    [HttpGet("home")]
    public Task<ApiResponse<RecommendFeedDto>> GetHomeAsync(string? cursor = null, int pageSize = 20) =>
        SuccessAsync(service.GetHomeAsync(cursor, pageSize, TryGetUserId()));

    [Authorize]
    [HttpPost("events/batch")]
    public Task<ApiResponse<object?>> AddEventsAsync(RecommendEventBatchInput input) => SuccessAsync(service.AddEventsAsync(input, GetUserId()));

    [Authorize]
    [HttpPost("items/{contentType}/{contentId:guid}/hide")]
    public Task<ApiResponse<object?>> HideAsync(string contentType, Guid contentId) => SuccessAsync(service.HideAsync(contentType, contentId, GetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
