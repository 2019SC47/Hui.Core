using Hui.Core.Forum.Topics;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Forum.Controllers;

[ApiController]
[Route("api/v1/forum")]
public class ForumController(ForumService service) : AbpControllerBase
{
    [HttpGet("boards")]
    public Task<List<ForumBoardDto>> GetBoardsAsync() => service.GetBoardsAsync(TryGetUserId());

    [HttpGet("boards/tree")]
    public Task<List<ForumBoardTreeDto>> GetBoardTreeAsync() => service.GetBoardTreeAsync(TryGetUserId());

    [Authorize]
    [HttpPost("boards/{boardId:guid}/subscribe")]
    public Task SubscribeBoardAsync(Guid boardId) => service.SubscribeBoardAsync(boardId, GetUserId());

    [Authorize]
    [HttpDelete("boards/{boardId:guid}/subscribe")]
    public async Task<IActionResult> UnsubscribeBoardAsync(Guid boardId)
    {
        await service.UnsubscribeBoardAsync(boardId, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpGet("boards/subscribed")]
    public Task<List<ForumBoardDto>> GetSubscribedBoardsAsync() => service.GetSubscribedBoardsAsync(GetUserId());

    [HttpGet("topics")]
    public Task<PageResult<ForumTopicDto>> GetTopicsAsync([FromQuery] ForumTopicQuery input) => service.GetTopicsAsync(input);

    [Authorize]
    [HttpGet("favorites")]
    public Task<PageResult<ForumFavoriteDto>> GetFavoritesAsync([FromQuery] PageRequest input) =>
        service.GetFavoritesAsync(input, GetUserId());

    [HttpGet("topics/{id:guid}")]
    public async Task<ActionResult<ForumTopicDetailDto>> GetTopicAsync(Guid id)
    {
        var topic = await service.GetTopicAsync(id, TryGetUserId());
        return topic == null ? NotFound() : Ok(topic);
    }

    [Authorize]
    [HttpPost("topics/save")]
    public Task<Guid> SaveTopicAsync(SaveForumTopicInput input) => service.SaveTopicAsync(input, GetUserId());

    [Authorize]
    [HttpDelete("topics/{id:guid}")]
    public async Task<IActionResult> DeleteTopicAsync(Guid id)
    {
        await service.DeleteTopicAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPut("topics/{id:guid}/moderate")]
    public Task ModerateTopicAsync(Guid id, ModerateForumTopicInput input) => service.ModerateTopicAsync(id, input, GetUserId());

    [HttpGet("topics/{topicId:guid}/replies")]
    public Task<PageResult<ForumReplyDto>> GetRepliesAsync(Guid topicId, [FromQuery] ForumReplyQuery input) =>
        service.GetRepliesAsync(topicId, input);

    [Authorize]
    [HttpPost("topics/{topicId:guid}/replies")]
    public Task<Guid> AddReplyAsync(Guid topicId, AddForumReplyInput input) => service.AddReplyAsync(topicId, input, GetUserId());

    [Authorize]
    [HttpDelete("replies/{id:guid}")]
    public async Task<IActionResult> DeleteReplyAsync(Guid id)
    {
        await service.DeleteReplyAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPost("topics/{topicId:guid}/like")]
    public Task<ToggleForumResultDto> ToggleLikeAsync(Guid topicId) => service.ToggleLikeAsync(topicId, GetUserId());

    [Authorize]
    [HttpPost("topics/{topicId:guid}/favorite")]
    public Task<ToggleForumResultDto> ToggleFavoriteAsync(Guid topicId) => service.ToggleFavoriteAsync(topicId, GetUserId());

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
