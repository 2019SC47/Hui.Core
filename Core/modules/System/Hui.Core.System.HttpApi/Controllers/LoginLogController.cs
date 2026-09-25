using Hui.Core.Paging;
using Hui.Core.System.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/login-logs")]
public class LoginLogController(LoginLogService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<LoginLogDto>> GetListAsync([FromQuery] LoginLogQuery input) => service.GetListAsync(input);
}
