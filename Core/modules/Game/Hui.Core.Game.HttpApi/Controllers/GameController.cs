using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Game.Controllers;

[ApiController]
[Route("api/v1/games")]
public class GameController(GameService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<GameDto>>> GetListAsync([FromQuery] GameQuery input) =>
        SuccessAsync(service.GetListAsync(input, TryGetUserId()));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<GameDetailDto>>> GetAsync(Guid id)
    {
        var game = await service.GetAsync(id, TryGetUserId());
        return SuccessOrNotFound(game);
    }

    [Authorize]
    [HttpPost("{id:guid}/follow")]
    public Task<ApiResponse<object?>> FollowAsync(Guid id) => SuccessAsync(service.FollowAsync(id, GetUserId()));

    [Authorize]
    [HttpDelete("{id:guid}/follow")]
    public Task<ApiResponse<object?>> UnfollowAsync(Guid id) => SuccessAsync(service.UnfollowAsync(id, GetUserId()));

    [Authorize]
    [HttpGet("following")]
    public Task<ApiResponse<List<GameDto>>> GetFollowingAsync() => SuccessAsync(service.GetFollowingAsync(GetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
