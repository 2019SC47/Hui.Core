using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Space.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/space")]
public class SpaceAdminController(SpaceAdminService service) : BaseApiController
{
    [HttpGet("posts")]
    public Task<ApiResponse<PageResult<SpaceAdminPostDto>>> GetPostsAsync([FromQuery] SpaceAdminPostQuery input) => SuccessAsync(service.GetPostsAsync(input));

    [HttpDelete("posts/{id:guid}")]
    public Task<ApiResponse<object?>> DeletePostAsync(Guid id) => SuccessAsync(service.DeletePostAsync(id));

    [HttpGet("comments")]
    public Task<ApiResponse<List<SpaceAdminCommentDto>>> GetCommentsAsync(Guid? postId) => SuccessAsync(service.GetCommentsAsync(postId));

    [HttpGet("comments/page")]
    public Task<ApiResponse<PageResult<SpaceAdminCommentDto>>> GetCommentsPageAsync([FromQuery] SpaceAdminCommentQuery input) =>
        SuccessAsync(service.GetCommentsPageAsync(input));

    [HttpDelete("comments/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCommentAsync(Guid id) => SuccessAsync(service.DeleteCommentAsync(id));
}
