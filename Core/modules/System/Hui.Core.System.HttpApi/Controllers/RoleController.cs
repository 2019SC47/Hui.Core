using Hui.Core.HttpApi;
using Hui.Core.System.Roles;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/admin/system/roles")]
public class RoleController(RoleService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<List<RoleDto>>> GetListAsync() => SuccessAsync(service.GetListAsync());

    [HttpGet("fixed")]
    public Task<ApiResponse<List<FixedRoleDto>>> GetFixedRolesAsync() => SuccessAsync(service.GetFixedRolesAsync());

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveRoleInput input) => SuccessAsync(service.SaveAsync(input));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));
}

