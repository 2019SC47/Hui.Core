using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.System.I18n;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/i18n")]
public class I18nController(I18nService service) : BaseApiController
{
    [AllowAnonymous]
    [HttpGet("resources")]
    public Task<ApiResponse<Dictionary<string, string>>> GetResourcesAsync(string systemCode, string language) =>
        SuccessAsync(service.GetResourcesAsync(systemCode, language));

    [AllowAnonymous]
    [HttpGet("version")]
    public Task<ApiResponse<I18nVersionDto>> GetVersionAsync(string systemCode, string language) =>
        SuccessAsync(service.GetVersionAsync(systemCode, language));
}

[ApiController]
[Authorize]
[Route("api/v1/admin/system/i18n")]
public class I18nAdminController(I18nService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<I18nResourceDto>>> GetListAsync([FromQuery] I18nResourceQuery input) =>
        SuccessAsync(service.GetAdminListAsync(input));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveI18nResourceInput input) => SuccessAsync(service.SaveAsync(input));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));
}
