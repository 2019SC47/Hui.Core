using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Game.Controllers;

[ApiController]
[Route("api/v1/games")]
public class GameController(GameService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<GameDto>> GetListAsync([FromQuery] GameQuery input) =>
        service.GetListAsync(input, TryGetUserId());

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<GameDetailDto>> GetAsync(Guid id)
    {
        var game = await service.GetAsync(id, TryGetUserId());
        return game == null ? NotFound() : Ok(game);
    }

    [Authorize]
    [HttpPost("{id:guid}/follow")]
    public Task FollowAsync(Guid id) => service.FollowAsync(id, GetUserId());

    [Authorize]
    [HttpDelete("{id:guid}/follow")]
    public async Task<IActionResult> UnfollowAsync(Guid id)
    {
        await service.UnfollowAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpGet("following")]
    public Task<List<GameDto>> GetFollowingAsync() => service.GetFollowingAsync(GetUserId());

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
