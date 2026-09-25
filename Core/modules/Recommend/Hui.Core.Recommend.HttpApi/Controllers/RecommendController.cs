using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Recommend.Controllers;

[ApiController]
[Route("api/v1/recommend")]
public class RecommendController(RecommendService service) : AbpControllerBase
{
    [HttpGet("home")]
    public Task<RecommendFeedDto> GetHomeAsync(string? cursor = null, int pageSize = 20) =>
        service.GetHomeAsync(cursor, pageSize, TryGetUserId());

    [Authorize]
    [HttpPost("events/batch")]
    public Task AddEventsAsync(RecommendEventBatchInput input) => service.AddEventsAsync(input, GetUserId());

    [Authorize]
    [HttpPost("items/{contentType}/{contentId:guid}/hide")]
    public Task HideAsync(string contentType, Guid contentId) => service.HideAsync(contentType, contentId, GetUserId());

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
