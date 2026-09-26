using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Member.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/members")]
public class MemberAdminController(MemberAdminService service) : AbpControllerBase
{
    [HttpGet]
    public Task<PageResult<MemberAdminDto>> GetListAsync([FromQuery] MemberAdminQuery input) => service.GetListAsync(input);

    [HttpPut("super")]
    public Task SetSuperAsync(SetSuperMemberInput input) => service.SetSuperAsync(input);

    [HttpDelete("super/{userId:guid}")]
    public Task SetNormalAsync(Guid userId) => service.SetNormalAsync(userId);

    [HttpPost("{userId:guid}/account/adjust")]
    public Task AdjustAccountAsync(Guid userId, AdjustMemberAccountInput input) => service.AdjustAccountAsync(userId, input);

    [HttpPost("{userId:guid}/growth/adjust")]
    public Task AdjustGrowthAsync(Guid userId, AdjustMemberGrowthInput input) => service.AdjustGrowthAsync(userId, input);
}
