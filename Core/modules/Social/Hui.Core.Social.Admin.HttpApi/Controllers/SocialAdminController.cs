using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Social.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/social")]
public class SocialAdminController(SocialAdminService service) : AbpControllerBase
{
    [HttpGet("friends")]
    public Task<PageResult<SocialAdminFriendDto>> GetFriendsAsync([FromQuery] SocialAdminFriendQuery input) => service.GetFriendsAsync(input);

    [HttpGet("requests")]
    public Task<PageResult<SocialAdminRequestDto>> GetRequestsAsync([FromQuery] SocialAdminRequestQuery input) => service.GetRequestsAsync(input);

    [HttpDelete("friends")]
    public async Task<IActionResult> DeleteFriendPairAsync(Guid userId, Guid friendId)
    {
        await service.DeleteFriendPairAsync(userId, friendId);
        return NoContent();
    }
}
