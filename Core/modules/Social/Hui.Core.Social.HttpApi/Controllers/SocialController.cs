using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.Social.Friends;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Social.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/social")]
public class SocialController(SocialService service) : BaseApiController
{
    [HttpGet("users")]
    public Task<ApiResponse<PageResult<SocialUserDto>>> SearchUsersAsync([FromQuery] SocialUserQuery input) => SuccessAsync(service.SearchUsersAsync(input, GetUserId()));

    [HttpGet("friends")]
    public Task<ApiResponse<List<FriendDto>>> GetFriendsAsync(Guid? groupId) => SuccessAsync(service.GetFriendsAsync(GetUserId(), groupId));

    [HttpGet("friends/page")]
    public Task<ApiResponse<PageResult<FriendDto>>> GetFriendsPageAsync([FromQuery] FriendPageQuery input) =>
        SuccessAsync(service.GetFriendsPageAsync(GetUserId(), input));

    [HttpGet("friends/{userId:guid}/state")]
    public Task<ApiResponse<FriendStateDto>> GetFriendStateAsync(Guid userId) => SuccessAsync(service.GetFriendStateAsync(userId, GetUserId()));

    [HttpPut("friends/{friendId:guid}")]
    public Task<ApiResponse<object?>> UpdateFriendAsync(Guid friendId, UpdateFriendInput input) => SuccessAsync(service.UpdateFriendAsync(friendId, input, GetUserId()));

    [HttpDelete("friends/{friendId:guid}")]
    public Task<ApiResponse<object?>> DeleteFriendAsync(Guid friendId) => SuccessAsync(service.DeleteFriendAsync(friendId, GetUserId()));

    [HttpGet("requests/received")]
    public Task<ApiResponse<List<FriendRequestDto>>> GetReceivedRequestsAsync() => SuccessAsync(service.GetReceivedRequestsAsync(GetUserId()));

    [HttpGet("requests/sent")]
    public Task<ApiResponse<List<FriendRequestDto>>> GetSentRequestsAsync() => SuccessAsync(service.GetSentRequestsAsync(GetUserId()));

    [HttpPost("requests")]
    public Task<ApiResponse<Guid>> SendRequestAsync(SendFriendRequestInput input) => SuccessAsync(service.SendRequestAsync(input, GetUserId()));

    [HttpPost("requests/{id:guid}/accept")]
    public Task<ApiResponse<object?>> AcceptRequestAsync(Guid id) => SuccessAsync(service.AcceptRequestAsync(id, GetUserId()));


    [HttpPost("requests/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelSentRequestAsync(Guid id) => SuccessAsync(service.CancelSentRequestAsync(id, GetUserId()));

    [HttpPost("requests/{id:guid}/reject")]
    public Task<ApiResponse<object?>> RejectRequestAsync(Guid id) => SuccessAsync(service.RejectRequestAsync(id, GetUserId()));

    [HttpGet("groups")]
    public Task<ApiResponse<List<ContactGroupDto>>> GetGroupsAsync() => SuccessAsync(service.GetGroupsAsync(GetUserId()));

    [HttpGet("groups/summary")]
    public Task<ApiResponse<ContactGroupSummaryDto>> GetGroupSummaryAsync() => SuccessAsync(service.GetGroupSummaryAsync(GetUserId()));

    [HttpPost("groups/save")]
    public Task<ApiResponse<Guid>> SaveGroupAsync(SaveContactGroupInput input) => SuccessAsync(service.SaveGroupAsync(input, GetUserId()));

    [HttpDelete("groups/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteGroupAsync(Guid id) => SuccessAsync(service.DeleteGroupAsync(id, GetUserId()));

    [HttpGet("blocks")]
    public Task<ApiResponse<List<BlockedUserDto>>> GetBlocksAsync() => SuccessAsync(service.GetBlocksAsync(GetUserId()));

    [HttpGet("blocks/page")]
    public Task<ApiResponse<PageResult<BlockedUserDto>>> GetBlocksPageAsync([FromQuery] BlockPageQuery input) =>
        SuccessAsync(service.GetBlocksPageAsync(GetUserId(), input));

    [HttpPost("blocks/{userId:guid}")]
    public Task<ApiResponse<object?>> BlockAsync(Guid userId) => SuccessAsync(service.BlockAsync(userId, GetUserId()));

    [HttpDelete("blocks/{userId:guid}")]
    public Task<ApiResponse<object?>> UnblockAsync(Guid userId) => SuccessAsync(service.UnblockAsync(userId, GetUserId()));

    [HttpPost("following/{userId:guid}")]
    public Task<ApiResponse<object?>> FollowAsync(Guid userId) => SuccessAsync(service.FollowAsync(userId, GetUserId()));

    [HttpDelete("following/{userId:guid}")]
    public Task<ApiResponse<object?>> UnfollowAsync(Guid userId) => SuccessAsync(service.UnfollowAsync(userId, GetUserId()));

    [AllowAnonymous]
    [HttpGet("users/{userId:guid}/following")]
    public Task<ApiResponse<PageResult<FollowUserDto>>> GetFollowingAsync(Guid userId, [FromQuery] FollowUserQuery input) => SuccessAsync(service.GetFollowingAsync(userId, input, TryGetUserId()));

    [AllowAnonymous]
    [HttpGet("users/{userId:guid}/followers")]
    public Task<ApiResponse<PageResult<FollowUserDto>>> GetFollowersAsync(Guid userId, [FromQuery] FollowUserQuery input) => SuccessAsync(service.GetFollowersAsync(userId, input, TryGetUserId()));

    [AllowAnonymous]
    [HttpGet("users/{userId:guid}/follow-stats")]
    public Task<ApiResponse<FollowStatsDto>> GetFollowStatsAsync(Guid userId) => SuccessAsync(service.GetFollowStatsAsync(userId));

    [HttpGet("users/{userId:guid}/follow-state")]
    public Task<ApiResponse<FollowStateDto>> GetFollowStateAsync(Guid userId) => SuccessAsync(service.GetFollowStateAsync(userId, GetUserId()));

    private Guid GetUserId()
    {
        return TryGetUserId() ?? throw new UnauthorizedAccessException();
    }

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
