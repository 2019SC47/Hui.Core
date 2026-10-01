using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Member.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/members")]
public class MemberAdminController(MemberAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<MemberAdminDto>>> GetListAsync([FromQuery] MemberAdminQuery input) => SuccessAsync(service.GetListAsync(input));

    [HttpPut("super")]
    public Task<ApiResponse<object?>> SetSuperAsync(SetSuperMemberInput input) => SuccessAsync(service.SetSuperAsync(input));

    [HttpDelete("super/{userId:guid}")]
    public Task<ApiResponse<object?>> SetNormalAsync(Guid userId) => SuccessAsync(service.SetNormalAsync(userId));

    [HttpPost("{userId:guid}/account/adjust")]
    public Task<ApiResponse<object?>> AdjustAccountAsync(Guid userId, AdjustMemberAccountInput input) => SuccessAsync(service.AdjustAccountAsync(userId, input));

    [HttpPost("{userId:guid}/growth/adjust")]
    public Task<ApiResponse<object?>> AdjustGrowthAsync(Guid userId, AdjustMemberGrowthInput input) => SuccessAsync(service.AdjustGrowthAsync(userId, input));
}
