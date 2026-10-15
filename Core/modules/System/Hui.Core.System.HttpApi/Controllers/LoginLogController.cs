using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.System.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/login-logs")]
public class LoginLogController(LoginLogService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<LoginLogDto>>> GetListAsync([FromQuery] LoginLogQuery input) => SuccessAsync(service.GetListAsync(input));

    [HttpGet("stream")]
    public Task<ApiResponse<LoginLogCursorResultDto>> GetStreamAsync([FromQuery] LoginLogQuery input)
    {
        var viewerId = Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id)
            && id != Guid.Empty ? id : throw new UnauthorizedAccessException();
        return SuccessAsync(service.GetStreamAsync(viewerId, input));
    }
}
