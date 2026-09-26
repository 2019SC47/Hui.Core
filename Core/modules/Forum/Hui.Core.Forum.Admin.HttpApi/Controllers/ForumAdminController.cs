using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Forum.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/forum")]
public class ForumAdminController(ForumAdminService service) : AbpControllerBase
{
    [HttpGet("boards")]
    public Task<List<ForumAdminBoardDto>> GetBoardsAsync() => service.GetBoardsAsync();

    [HttpPost("boards/save")]
    public Task<Guid> SaveBoardAsync(SaveForumBoardInput input) => service.SaveBoardAsync(input);

    [HttpDelete("boards/{id:guid}")]
    public async Task<IActionResult> DeleteBoardAsync(Guid id)
    {
        await service.DeleteBoardAsync(id);
        return NoContent();
    }

    [HttpGet("board-managers")]
    public Task<List<ForumBoardManagerDto>> GetBoardManagersAsync(Guid? boardId) => service.GetBoardManagersAsync(boardId);

    [HttpPost("board-managers")]
    public Task SaveBoardManagerAsync(SaveForumBoardManagerInput input) => service.SaveBoardManagerAsync(input);

    [HttpDelete("board-managers/{boardId:guid}/{userId:guid}")]
    public async Task<IActionResult> DeleteBoardManagerAsync(Guid boardId, Guid userId)
    {
        await service.DeleteBoardManagerAsync(boardId, userId);
        return NoContent();
    }

    [HttpGet("topics")]
    public Task<PageResult<ForumAdminTopicDto>> GetTopicsAsync([FromQuery] ForumAdminTopicQuery input) => service.GetTopicsAsync(input);

    [HttpPut("topics/{id:guid}")]
    public Task ChangeTopicAsync(Guid id, ChangeForumTopicInput input) => service.ChangeTopicAsync(id, input);

    [HttpDelete("topics/{id:guid}")]
    public async Task<IActionResult> DeleteTopicAsync(Guid id)
    {
        await service.DeleteTopicAsync(id);
        return NoContent();
    }

    [HttpGet("replies")]
    public Task<List<ForumAdminReplyDto>> GetRepliesAsync(Guid? topicId) => service.GetRepliesAsync(topicId);

    [HttpGet("replies/page")]
    public Task<PageResult<ForumAdminReplyDto>> GetRepliesPageAsync([FromQuery] ForumAdminReplyQuery input) =>
        service.GetRepliesPageAsync(input);

    [HttpDelete("replies/{id:guid}")]
    public async Task<IActionResult> DeleteReplyAsync(Guid id)
    {
        await service.DeleteReplyAsync(id);
        return NoContent();
    }
}
