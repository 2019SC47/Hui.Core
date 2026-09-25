using Hui.Core.System.Configs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/config")]
public class ConfigController(ConfigService service) : AbpControllerBase
{
    [AllowAnonymous]
    [HttpGet("public")]
    public Task<Dictionary<string, string?>> GetPublicAsync(string? groupCode = null) => service.GetPublicAsync(groupCode);
}

[Authorize]
[ApiController]
[Route("api/v1/admin/system/configs")]
public class ConfigAdminController(ConfigService service) : AbpControllerBase
{
    [HttpGet]
    public Task<List<ConfigDto>> GetListAsync(string? groupCode = null) => service.GetListAsync(groupCode);

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveConfigInput input) => service.SaveAsync(input);

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }
}
