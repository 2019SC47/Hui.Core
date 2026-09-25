using Hui.Core.System.ApiActions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/api-actions")]
public class ApiActionController(ApiActionService service) : AbpControllerBase
{
    [HttpGet] public Task<List<ApiActionDto>> GetListAsync() => service.GetListAsync();
    [HttpPost("save")] public async Task<IActionResult> SaveAsync(SaveApiActionInput input) { await service.SaveAsync(input); return NoContent(); }
}

