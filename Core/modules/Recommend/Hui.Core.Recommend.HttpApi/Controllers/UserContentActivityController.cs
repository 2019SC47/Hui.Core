using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Recommend.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/me")]
public class UserContentActivityController(RecommendService service) : AbpControllerBase
{
    [HttpGet("likes")]
    public Task<PageResult<UserContentActivityDto>> GetLikesAsync([FromQuery] UserContentActivityQuery input) =>
        service.GetLikesAsync(input, GetUserId());

    [HttpGet("favorites")]
    public Task<PageResult<UserContentActivityDto>> GetFavoritesAsync([FromQuery] UserContentActivityQuery input) =>
        service.GetFavoritesAsync(input, GetUserId());

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
