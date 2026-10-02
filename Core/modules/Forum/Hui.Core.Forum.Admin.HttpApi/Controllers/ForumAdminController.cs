using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Forum.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/forum")]
public class ForumAdminController(ForumAdminService service) : BaseApiController
{
    [HttpGet("boards")]
    public Task<ApiResponse<List<ForumAdminBoardDto>>> GetBoardsAsync() => SuccessAsync(service.GetBoardsAsync());

    [HttpPost("boards/save")]
    public Task<ApiResponse<Guid>> SaveBoardAsync(SaveForumBoardInput input) => SuccessAsync(service.SaveBoardAsync(input));

    [HttpDelete("boards/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteBoardAsync(Guid id) => SuccessAsync(service.DeleteBoardAsync(id));

    [HttpGet("board-managers")]
    public Task<ApiResponse<List<ForumBoardManagerDto>>> GetBoardManagersAsync(Guid? boardId) => SuccessAsync(service.GetBoardManagersAsync(boardId));

    [HttpPost("board-managers")]
    public Task<ApiResponse<object?>> SaveBoardManagerAsync(SaveForumBoardManagerInput input) => SuccessAsync(service.SaveBoardManagerAsync(input));

    [HttpDelete("board-managers/{boardId:guid}/{userId:guid}")]
    public Task<ApiResponse<object?>> DeleteBoardManagerAsync(Guid boardId, Guid userId) => SuccessAsync(service.DeleteBoardManagerAsync(boardId, userId));

    [HttpGet("topics")]
    public Task<ApiResponse<PageResult<ForumAdminTopicDto>>> GetTopicsAsync([FromQuery] ForumAdminTopicQuery input) => SuccessAsync(service.GetTopicsAsync(input));

    [HttpPut("topics/{id:guid}")]
    public Task<ApiResponse<object?>> ChangeTopicAsync(Guid id, ChangeForumTopicInput input) => SuccessAsync(service.ChangeTopicAsync(id, input));

    [HttpDelete("topics/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteTopicAsync(Guid id) => SuccessAsync(service.DeleteTopicAsync(id));

    [HttpGet("replies")]
    public Task<ApiResponse<List<ForumAdminReplyDto>>> GetRepliesAsync(Guid? topicId) => SuccessAsync(service.GetRepliesAsync(topicId));

    [HttpGet("replies/page")]
    public Task<ApiResponse<PageResult<ForumAdminReplyDto>>> GetRepliesPageAsync([FromQuery] ForumAdminReplyQuery input) =>
        SuccessAsync(service.GetRepliesPageAsync(input));

    [HttpDelete("replies/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteReplyAsync(Guid id) => SuccessAsync(service.DeleteReplyAsync(id));
}
