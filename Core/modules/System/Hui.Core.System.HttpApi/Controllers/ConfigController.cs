using Hui.Core.HttpApi;
using Hui.Core.System.Configs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/config")]
public class ConfigController(ConfigService service) : BaseApiController
{
    [AllowAnonymous]
    [HttpGet("public")]
    public Task<ApiResponse<Dictionary<string, string?>>> GetPublicAsync(string? groupCode = null) =>
        SuccessAsync(service.GetPublicAsync(groupCode));
}

[Authorize]
[ApiController]
[Route("api/v1/admin/system/configs")]
public class ConfigAdminController(ConfigService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<List<ConfigDto>>> GetListAsync(string? groupCode = null) => SuccessAsync(service.GetListAsync(groupCode));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveConfigInput input) => SuccessAsync(service.SaveAsync(input));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));
}
