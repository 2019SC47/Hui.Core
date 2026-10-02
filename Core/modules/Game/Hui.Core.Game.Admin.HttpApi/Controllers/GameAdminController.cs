using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Game.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/games")]
public class GameAdminController(GameAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<GameAdminDto>>> GetListAsync([FromQuery] GameAdminQuery input) => SuccessAsync(service.GetListAsync(input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<GameAdminDetailDto>>> GetAsync(Guid id)
    {
        var item = await service.GetAsync(id);
        return SuccessOrNotFound(item);
    }

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveGameAdminInput input) => SuccessAsync(service.SaveAsync(input));

    [HttpPost("sync-steam")]
    public Task<ApiResponse<object?>> SyncSteamAsync(CancellationToken cancellationToken) => SuccessAsync(service.SyncSteamAsync(cancellationToken));
}
