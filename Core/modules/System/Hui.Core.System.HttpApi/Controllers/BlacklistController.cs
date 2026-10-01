using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.System.Blacklists;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.System.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/system/blacklist")]
public class BlacklistController(BlacklistService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<BlacklistDto>>> GetListAsync([FromQuery] BlacklistQuery input) => SuccessAsync(service.GetListAsync(input));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveBlacklistInput input) => SuccessAsync(service.SaveAsync(input));

    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));
}
