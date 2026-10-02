using Hui.Core.Forum.Topics;
using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Forum.Controllers;

[ApiController]
[Route("api/v1/forum")]
public class ForumController(ForumService service) : BaseApiController
{
    [HttpGet("boards")]
    public Task<ApiResponse<List<ForumBoardDto>>> GetBoardsAsync() => SuccessAsync(service.GetBoardsAsync(TryGetUserId()));

    [HttpGet("boards/tree")]
    public Task<ApiResponse<List<ForumBoardTreeDto>>> GetBoardTreeAsync() => SuccessAsync(service.GetBoardTreeAsync(TryGetUserId()));

    [Authorize]
    [HttpPost("boards/{boardId:guid}/subscribe")]
    public Task<ApiResponse<object?>> SubscribeBoardAsync(Guid boardId) => SuccessAsync(service.SubscribeBoardAsync(boardId, GetUserId()));

    [Authorize]
    [HttpDelete("boards/{boardId:guid}/subscribe")]
    public Task<ApiResponse<object?>> UnsubscribeBoardAsync(Guid boardId) => SuccessAsync(service.UnsubscribeBoardAsync(boardId, GetUserId()));

    [Authorize]
    [HttpGet("boards/subscribed")]
    public Task<ApiResponse<List<ForumBoardDto>>> GetSubscribedBoardsAsync() => SuccessAsync(service.GetSubscribedBoardsAsync(GetUserId()));

    [HttpGet("topics")]
    public Task<ApiResponse<PageResult<ForumTopicDto>>> GetTopicsAsync([FromQuery] ForumTopicQuery input) => SuccessAsync(service.GetTopicsAsync(input));

    [Authorize]
    [HttpGet("favorites")]
    public Task<ApiResponse<PageResult<ForumFavoriteDto>>> GetFavoritesAsync([FromQuery] PageRequest input) =>
        SuccessAsync(service.GetFavoritesAsync(input, GetUserId()));

    [HttpGet("topics/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ForumTopicDetailDto>>> GetTopicAsync(Guid id)
    {
        var topic = await service.GetTopicAsync(id, TryGetUserId());
        return SuccessOrNotFound(topic);
    }

    [Authorize]
    [HttpPost("topics/save")]
    public Task<ApiResponse<Guid>> SaveTopicAsync(SaveForumTopicInput input) => SuccessAsync(service.SaveTopicAsync(input, GetUserId()));

    [Authorize]
    [HttpDelete("topics/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteTopicAsync(Guid id) => SuccessAsync(service.DeleteTopicAsync(id, GetUserId()));

    [Authorize]
    [HttpPut("topics/{id:guid}/moderate")]
    public Task<ApiResponse<object?>> ModerateTopicAsync(Guid id, ModerateForumTopicInput input) => SuccessAsync(service.ModerateTopicAsync(id, input, GetUserId()));

    [HttpGet("topics/{topicId:guid}/replies")]
    public Task<ApiResponse<PageResult<ForumReplyDto>>> GetRepliesAsync(Guid topicId, [FromQuery] ForumReplyQuery input) =>
        SuccessAsync(service.GetRepliesAsync(topicId, input));

    [Authorize]
    [HttpPost("topics/{topicId:guid}/replies")]
    public Task<ApiResponse<Guid>> AddReplyAsync(Guid topicId, AddForumReplyInput input) => SuccessAsync(service.AddReplyAsync(topicId, input, GetUserId()));

    [Authorize]
    [HttpDelete("replies/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteReplyAsync(Guid id) => SuccessAsync(service.DeleteReplyAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("topics/{topicId:guid}/like")]
    public Task<ApiResponse<ToggleForumResultDto>> ToggleLikeAsync(Guid topicId) => SuccessAsync(service.ToggleLikeAsync(topicId, GetUserId()));

    [Authorize]
    [HttpPost("topics/{topicId:guid}/favorite")]
    public Task<ApiResponse<ToggleForumResultDto>> ToggleFavoriteAsync(Guid topicId) => SuccessAsync(service.ToggleFavoriteAsync(topicId, GetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
