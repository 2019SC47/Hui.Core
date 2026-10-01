using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Recommend.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/me")]
public class UserContentActivityController(RecommendService service) : BaseApiController
{
    [HttpGet("likes")]
    public Task<ApiResponse<PageResult<UserContentActivityDto>>> GetLikesAsync([FromQuery] UserContentActivityQuery input) =>
        SuccessAsync(service.GetLikesAsync(input, GetUserId()));

    [HttpGet("likes/counts")]
    public Task<ApiResponse<UserContentActivityCountDto>> GetLikeCountsAsync() => SuccessAsync(service.GetLikeCountsAsync(GetUserId()));

    [HttpGet("favorites")]
    public Task<ApiResponse<PageResult<UserContentActivityDto>>> GetFavoritesAsync([FromQuery] UserContentActivityQuery input) =>
        SuccessAsync(service.GetFavoritesAsync(input, GetUserId()));

    [HttpGet("favorites/counts")]
    public Task<ApiResponse<UserContentActivityCountDto>> GetFavoriteCountsAsync() => SuccessAsync(service.GetFavoriteCountsAsync(GetUserId()));

    [HttpGet("favorite-folders")]
    public Task<ApiResponse<List<FavoriteFolderDto>>> GetFavoriteFoldersAsync() => SuccessAsync(service.GetFavoriteFoldersAsync(GetUserId()));

    [HttpGet("favorite-folders/by-content")]
    public Task<ApiResponse<List<Guid>>> GetFavoriteFolderIdsByContentAsync([FromQuery] string contentType, [FromQuery] Guid contentId) =>
        SuccessAsync(service.GetFavoriteFolderIdsByContentAsync(contentType, contentId, GetUserId()));

    [HttpPost("favorite-folders")]
    public Task<ApiResponse<Guid>> CreateFavoriteFolderAsync(SaveFavoriteFolderInput input) =>
        SuccessAsync(service.CreateFavoriteFolderAsync(input, GetUserId()));

    [HttpPut("favorite-folders/{id:guid}")]
    public Task<ApiResponse<object?>> UpdateFavoriteFolderAsync(Guid id, SaveFavoriteFolderInput input) =>
        SuccessAsync(service.UpdateFavoriteFolderAsync(id, input, GetUserId()));

    [HttpDelete("favorite-folders/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteFavoriteFolderAsync(Guid id) => SuccessAsync(service.DeleteFavoriteFolderAsync(id, GetUserId()));

    [HttpGet("favorite-folders/{id:guid}/items")]
    public Task<ApiResponse<PageResult<UserContentActivityDto>>> GetFavoriteFolderItemsAsync(Guid id, [FromQuery] UserContentActivityQuery input) =>
        SuccessAsync(service.GetFavoriteFolderItemsAsync(id, input, GetUserId()));

    [HttpPost("favorite-folders/{id:guid}/items")]
    public Task<ApiResponse<object?>> AddFavoriteFolderItemAsync(Guid id, AddFavoriteFolderItemInput input) =>
        SuccessAsync(service.AddFavoriteFolderItemAsync(id, input, GetUserId()));

    [HttpDelete("favorite-folders/{id:guid}/items/{contentType}/{contentId:guid}")]
    public Task<ApiResponse<object?>> RemoveFavoriteFolderItemAsync(Guid id, string contentType, Guid contentId) =>
        SuccessAsync(service.RemoveFavoriteFolderItemAsync(id, contentType, contentId, GetUserId()));

    [HttpGet("replies")]
    public Task<ApiResponse<PageResult<UserReplyDto>>> GetRepliesAsync([FromQuery] UserReplyQuery input) =>
        SuccessAsync(service.GetRepliesAsync(input, GetUserId()));

    [HttpGet("replies/counts")]
    public Task<ApiResponse<UserReplyCountDto>> GetReplyCountsAsync() => SuccessAsync(service.GetReplyCountsAsync(GetUserId()));

    [HttpGet("history")]
    public Task<ApiResponse<PageResult<UserContentActivityDto>>> GetHistoryAsync([FromQuery] UserContentActivityQuery input) =>
        SuccessAsync(service.GetHistoryAsync(input, GetUserId()));

    [HttpGet("history/counts")]
    public Task<ApiResponse<UserContentActivityCountDto>> GetHistoryCountsAsync() => SuccessAsync(service.GetHistoryCountsAsync(GetUserId()));

    [HttpDelete("history")]
    public Task<ApiResponse<object?>> ClearHistoryAsync() => SuccessAsync(service.ClearHistoryAsync(GetUserId()));

    [HttpDelete("history/{contentType}/{contentId:guid}")]
    public Task<ApiResponse<object?>> RemoveHistoryAsync(string contentType, Guid contentId) =>
        SuccessAsync(service.RemoveHistoryAsync(contentType, contentId, GetUserId()));

    [HttpGet("drafts")]
    public Task<ApiResponse<PageResult<UserDraftDto>>> GetDraftsAsync([FromQuery] UserDraftQuery input) =>
        SuccessAsync(service.GetDraftsAsync(input, GetUserId()));

    [HttpGet("drafts/counts")]
    public Task<ApiResponse<UserDraftCountDto>> GetDraftCountsAsync() => SuccessAsync(service.GetDraftCountsAsync(GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
