using Hui.Core.Paging;
using Hui.Core.System.I18n;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[ApiController]
[Route("api/v1/i18n")]
public class I18nController(I18nService service) : AbpControllerBase
{
    [AllowAnonymous]
    [HttpGet("resources")]
    public Task<Dictionary<string, string>> GetResourcesAsync(string systemCode, string language) =>
        service.GetResourcesAsync(systemCode, language);

    [AllowAnonymous]
    [HttpGet("version")]
    public Task<I18nVersionDto> GetVersionAsync(string systemCode, string language) =>
        service.GetVersionAsync(systemCode, language);
}

[ApiController]
[Authorize]
[Route("api/v1/admin/system/i18n")]
public class I18nAdminController(I18nService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<I18nResourceDto>> GetListAsync([FromQuery] I18nResourceQuery input) =>
        service.GetAdminListAsync(input);

    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveI18nResourceInput input) => service.SaveAsync(input);

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }
}
