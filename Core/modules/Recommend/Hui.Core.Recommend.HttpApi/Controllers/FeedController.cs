using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Recommend.Controllers;

[ApiController]
[Route("api/v2/feed")]
public class FeedController(RecommendService service) : BaseApiController
{
    [HttpGet("home")]
    public Task<ApiResponse<RecommendFeedDto>> GetHomeAsync(string? cursor = null, int pageSize = 20) =>
        SuccessAsync(service.GetHomeAsync(cursor, pageSize, TryGetUserId()));

    [Authorize]
    [HttpGet("following")]
    public Task<ApiResponse<RecommendFeedDto>> GetFollowingAsync(string? cursor = null, int pageSize = 20) =>
        SuccessAsync(service.GetFollowingAsync(cursor, pageSize, GetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
