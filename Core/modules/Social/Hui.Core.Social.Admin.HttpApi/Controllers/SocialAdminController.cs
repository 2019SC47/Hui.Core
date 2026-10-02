using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Social.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/social")]
public class SocialAdminController(SocialAdminService service) : BaseApiController
{
    [HttpGet("friends")]
    public Task<ApiResponse<PageResult<SocialAdminFriendDto>>> GetFriendsAsync([FromQuery] SocialAdminFriendQuery input) => SuccessAsync(service.GetFriendsAsync(input));

    [HttpGet("requests")]
    public Task<ApiResponse<PageResult<SocialAdminRequestDto>>> GetRequestsAsync([FromQuery] SocialAdminRequestQuery input) => SuccessAsync(service.GetRequestsAsync(input));

    [HttpDelete("friends")]
    public Task<ApiResponse<object?>> DeleteFriendPairAsync(Guid userId, Guid friendId) => SuccessAsync(service.DeleteFriendPairAsync(userId, friendId));
}
