using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Member.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/member")]
public class MemberController(MemberService service) : AbpControllerBase
{
    [HttpGet("profile")]
    public Task<MemberProfileDto> GetProfileAsync() => service.GetProfileAsync(GetUserId());

    [HttpPost("checkin")]
    public Task<MemberCheckinResultDto> CheckinAsync() => service.CheckinAsync(GetUserId());

    [HttpGet("checkins")]
    public Task<List<MemberCheckinDto>> GetCheckinsAsync(int days = 30) => service.GetRecentCheckinsAsync(GetUserId(), days);

    [HttpGet("account")]
    public Task<MemberAccountDto> GetAccountAsync() => service.GetAccountAsync(GetUserId());

    [HttpGet("account/flows")]
    public Task<Hui.Core.Paging.PageResult<MemberAccountFlowDto>> GetAccountFlowsAsync([FromQuery] MemberAccountFlowQuery input) =>
        service.GetAccountFlowsAsync(input, GetUserId());

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
