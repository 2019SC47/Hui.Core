using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Recommend.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/me")]
public class UserContentActivityController(RecommendService service) : AbpControllerBase
{
    [HttpGet("likes")]
    public Task<PageResult<UserContentActivityDto>> GetLikesAsync([FromQuery] UserContentActivityQuery input) =>
        service.GetLikesAsync(input, GetUserId());

    [HttpGet("likes/counts")]
    public Task<UserContentActivityCountDto> GetLikeCountsAsync() => service.GetLikeCountsAsync(GetUserId());

    [HttpGet("favorites")]
    public Task<PageResult<UserContentActivityDto>> GetFavoritesAsync([FromQuery] UserContentActivityQuery input) =>
        service.GetFavoritesAsync(input, GetUserId());

    [HttpGet("favorites/counts")]
    public Task<UserContentActivityCountDto> GetFavoriteCountsAsync() => service.GetFavoriteCountsAsync(GetUserId());

    [HttpGet("favorite-folders")]
    public Task<List<FavoriteFolderDto>> GetFavoriteFoldersAsync() => service.GetFavoriteFoldersAsync(GetUserId());

    [HttpGet("favorite-folders/by-content")]
    public Task<List<Guid>> GetFavoriteFolderIdsByContentAsync([FromQuery] string contentType, [FromQuery] Guid contentId) =>
        service.GetFavoriteFolderIdsByContentAsync(contentType, contentId, GetUserId());

    [HttpPost("favorite-folders")]
    public Task<Guid> CreateFavoriteFolderAsync(SaveFavoriteFolderInput input) =>
        service.CreateFavoriteFolderAsync(input, GetUserId());

    [HttpPut("favorite-folders/{id:guid}")]
    public async Task<IActionResult> UpdateFavoriteFolderAsync(Guid id, SaveFavoriteFolderInput input)
    {
        await service.UpdateFavoriteFolderAsync(id, input, GetUserId());
        return NoContent();
    }

    [HttpDelete("favorite-folders/{id:guid}")]
    public async Task<IActionResult> DeleteFavoriteFolderAsync(Guid id)
    {
        await service.DeleteFavoriteFolderAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("favorite-folders/{id:guid}/items")]
    public Task<PageResult<UserContentActivityDto>> GetFavoriteFolderItemsAsync(Guid id, [FromQuery] UserContentActivityQuery input) =>
        service.GetFavoriteFolderItemsAsync(id, input, GetUserId());

    [HttpPost("favorite-folders/{id:guid}/items")]
    public async Task<IActionResult> AddFavoriteFolderItemAsync(Guid id, AddFavoriteFolderItemInput input)
    {
        await service.AddFavoriteFolderItemAsync(id, input, GetUserId());
        return NoContent();
    }

    [HttpDelete("favorite-folders/{id:guid}/items/{contentType}/{contentId:guid}")]
    public async Task<IActionResult> RemoveFavoriteFolderItemAsync(Guid id, string contentType, Guid contentId)
    {
        await service.RemoveFavoriteFolderItemAsync(id, contentType, contentId, GetUserId());
        return NoContent();
    }

    [HttpGet("replies")]
    public Task<PageResult<UserReplyDto>> GetRepliesAsync([FromQuery] UserReplyQuery input) =>
        service.GetRepliesAsync(input, GetUserId());

    [HttpGet("replies/counts")]
    public Task<UserReplyCountDto> GetReplyCountsAsync() => service.GetReplyCountsAsync(GetUserId());

    [HttpGet("history")]
    public Task<PageResult<UserContentActivityDto>> GetHistoryAsync([FromQuery] UserContentActivityQuery input) =>
        service.GetHistoryAsync(input, GetUserId());

    [HttpGet("history/counts")]
    public Task<UserContentActivityCountDto> GetHistoryCountsAsync() => service.GetHistoryCountsAsync(GetUserId());

    [HttpDelete("history")]
    public Task ClearHistoryAsync() => service.ClearHistoryAsync(GetUserId());

    [HttpDelete("history/{contentType}/{contentId:guid}")]
    public Task RemoveHistoryAsync(string contentType, Guid contentId) =>
        service.RemoveHistoryAsync(contentType, contentId, GetUserId());

    [HttpGet("drafts")]
    public Task<PageResult<UserDraftDto>> GetDraftsAsync([FromQuery] UserDraftQuery input) =>
        service.GetDraftsAsync(input, GetUserId());

    [HttpGet("drafts/counts")]
    public Task<UserDraftCountDto> GetDraftCountsAsync() => service.GetDraftCountsAsync(GetUserId());

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
