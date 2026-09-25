using Hui.Core.System.Roles;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/roles")]
public class RoleController(RoleService service) : AbpControllerBase
{
    [HttpGet]
    public Task<List<RoleDto>> GetListAsync() => service.GetListAsync();

    [HttpGet("fixed")]
    public Task<List<FixedRoleDto>> GetFixedRolesAsync() => service.GetFixedRolesAsync();

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveRoleInput input) => service.SaveAsync(input);

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }
}

