using Hui.Core.HttpApi;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Member.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/member")]
public class MemberController(MemberService service) : BaseApiController
{
    [HttpGet("profile")]
    public Task<ApiResponse<MemberProfileDto>> GetProfileAsync() => SuccessAsync(service.GetProfileAsync(GetUserId()));

    [HttpPost("checkin")]
    public Task<ApiResponse<MemberCheckinResultDto>> CheckinAsync() => SuccessAsync(service.CheckinAsync(GetUserId()));

    [HttpGet("checkins")]
    public Task<ApiResponse<List<MemberCheckinDto>>> GetCheckinsAsync(int days = 30) => SuccessAsync(service.GetRecentCheckinsAsync(GetUserId(), days));

    [HttpGet("account")]
    public Task<ApiResponse<MemberAccountDto>> GetAccountAsync() => SuccessAsync(service.GetAccountAsync(GetUserId()));

    [HttpGet("account/flows")]
    public Task<ApiResponse<Hui.Core.Paging.PageResult<MemberAccountFlowDto>>> GetAccountFlowsAsync([FromQuery] MemberAccountFlowQuery input) =>
        SuccessAsync(service.GetAccountFlowsAsync(input, GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
