using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Game.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/games")]
public class GameAdminController(GameAdminService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<GameAdminDto>> GetListAsync([FromQuery] GameAdminQuery input) => service.GetListAsync(input);

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<GameAdminDetailDto>> GetAsync(Guid id)
    {
        var item = await service.GetAsync(id);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveGameAdminInput input) => service.SaveAsync(input);

    [HttpPost("sync-steam")]
    public async Task<IActionResult> SyncSteamAsync(CancellationToken cancellationToken)
    {
        await service.SyncSteamAsync(cancellationToken);
        return NoContent();
    }
}
