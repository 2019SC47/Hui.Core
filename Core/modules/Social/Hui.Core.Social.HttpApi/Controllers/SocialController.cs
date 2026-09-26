using Hui.Core.Paging;
using Hui.Core.Social.Friends;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Social.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/social")]
public class SocialController(SocialService service) : AbpControllerBase
{
    [HttpGet("users")]
    public Task<PageResult<SocialUserDto>> SearchUsersAsync([FromQuery] SocialUserQuery input) => service.SearchUsersAsync(input, GetUserId());

    [HttpGet("friends")]
    public Task<List<FriendDto>> GetFriendsAsync(Guid? groupId) => service.GetFriendsAsync(GetUserId(), groupId);

    [HttpGet("friends/page")]
    public Task<PageResult<FriendDto>> GetFriendsPageAsync([FromQuery] FriendPageQuery input) =>
        service.GetFriendsPageAsync(GetUserId(), input);

    [HttpGet("friends/{userId:guid}/state")]
    public Task<FriendStateDto> GetFriendStateAsync(Guid userId) => service.GetFriendStateAsync(userId, GetUserId());

    [HttpPut("friends/{friendId:guid}")]
    public Task UpdateFriendAsync(Guid friendId, UpdateFriendInput input) => service.UpdateFriendAsync(friendId, input, GetUserId());

    [HttpDelete("friends/{friendId:guid}")]
    public async Task<IActionResult> DeleteFriendAsync(Guid friendId)
    {
        await service.DeleteFriendAsync(friendId, GetUserId());
        return NoContent();
    }

    [HttpGet("requests/received")]
    public Task<List<FriendRequestDto>> GetReceivedRequestsAsync() => service.GetReceivedRequestsAsync(GetUserId());

    [HttpGet("requests/sent")]
    public Task<List<FriendRequestDto>> GetSentRequestsAsync() => service.GetSentRequestsAsync(GetUserId());

    [HttpPost("requests")]
    public Task<Guid> SendRequestAsync(SendFriendRequestInput input) => service.SendRequestAsync(input, GetUserId());

    [HttpPost("requests/{id:guid}/accept")]
    public Task AcceptRequestAsync(Guid id) => service.AcceptRequestAsync(id, GetUserId());

    [HttpPost("requests/{id:guid}/reject")]
    public Task RejectRequestAsync(Guid id) => service.RejectRequestAsync(id, GetUserId());

    [HttpGet("groups")]
    public Task<List<ContactGroupDto>> GetGroupsAsync() => service.GetGroupsAsync(GetUserId());

    [HttpGet("groups/summary")]
    public Task<ContactGroupSummaryDto> GetGroupSummaryAsync() => service.GetGroupSummaryAsync(GetUserId());

    [HttpPost("groups/save")]
    public Task<Guid> SaveGroupAsync(SaveContactGroupInput input) => service.SaveGroupAsync(input, GetUserId());

    [HttpDelete("groups/{id:guid}")]
    public async Task<IActionResult> DeleteGroupAsync(Guid id)
    {
        await service.DeleteGroupAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("blocks")]
    public Task<List<BlockedUserDto>> GetBlocksAsync() => service.GetBlocksAsync(GetUserId());

    [HttpGet("blocks/page")]
    public Task<PageResult<BlockedUserDto>> GetBlocksPageAsync([FromQuery] BlockPageQuery input) =>
        service.GetBlocksPageAsync(GetUserId(), input);

    [HttpPost("blocks/{userId:guid}")]
    public Task BlockAsync(Guid userId) => service.BlockAsync(userId, GetUserId());

    [HttpDelete("blocks/{userId:guid}")]
    public async Task<IActionResult> UnblockAsync(Guid userId)
    {
        await service.UnblockAsync(userId, GetUserId());
        return NoContent();
    }

    [HttpPost("following/{userId:guid}")]
    public Task FollowAsync(Guid userId) => service.FollowAsync(userId, GetUserId());

    [HttpDelete("following/{userId:guid}")]
    public async Task<IActionResult> UnfollowAsync(Guid userId)
    {
        await service.UnfollowAsync(userId, GetUserId());
        return NoContent();
    }

    [AllowAnonymous]
    [HttpGet("users/{userId:guid}/following")]
    public Task<PageResult<FollowUserDto>> GetFollowingAsync(Guid userId, [FromQuery] FollowUserQuery input) => service.GetFollowingAsync(userId, input, TryGetUserId());

    [AllowAnonymous]
    [HttpGet("users/{userId:guid}/followers")]
    public Task<PageResult<FollowUserDto>> GetFollowersAsync(Guid userId, [FromQuery] FollowUserQuery input) => service.GetFollowersAsync(userId, input, TryGetUserId());

    [AllowAnonymous]
    [HttpGet("users/{userId:guid}/follow-stats")]
    public Task<FollowStatsDto> GetFollowStatsAsync(Guid userId) => service.GetFollowStatsAsync(userId);

    [HttpGet("users/{userId:guid}/follow-state")]
    public Task<FollowStateDto> GetFollowStateAsync(Guid userId) => service.GetFollowStateAsync(userId, GetUserId());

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
