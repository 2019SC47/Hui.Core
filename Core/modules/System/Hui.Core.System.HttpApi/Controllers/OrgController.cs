using Hui.Core.System.Orgs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/orgs")]
public class OrgController(OrgService service) : AbpControllerBase
{
    [HttpGet]
    public Task<List<OrgDto>> GetListAsync() => service.GetListAsync();

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveOrgInput input) => service.SaveAsync(input);

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }
}

