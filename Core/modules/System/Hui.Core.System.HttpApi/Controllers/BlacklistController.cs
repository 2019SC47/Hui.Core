using Hui.Core.Paging;
using Hui.Core.System.Blacklists;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/blacklist")]
public class BlacklistController(BlacklistService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<BlacklistDto>> GetListAsync([FromQuery] BlacklistQuery input) => service.GetListAsync(input);

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveBlacklistInput input) => service.SaveAsync(input);

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }
}
