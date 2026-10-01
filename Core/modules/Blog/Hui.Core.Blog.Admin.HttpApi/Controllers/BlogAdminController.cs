using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Blog.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/blog")]
public class BlogAdminController(BlogAdminService service) : BaseApiController
{
    [HttpGet("posts")]
    public Task<ApiResponse<PageResult<BlogAdminPostDto>>> GetPostsAsync([FromQuery] BlogAdminPostQuery input) => SuccessAsync(service.GetPostsAsync(input));

    [HttpPut("posts/{id:guid}/status")]
    public Task<ApiResponse<object?>> ChangeStatusAsync(Guid id, ChangeBlogStatusInput input) => SuccessAsync(service.ChangeStatusAsync(id, input.Status));

    [HttpDelete("posts/{id:guid}")]
    public Task<ApiResponse<object?>> DeletePostAsync(Guid id) => SuccessAsync(service.DeletePostAsync(id));

    [HttpGet("comments")]
    public Task<ApiResponse<List<BlogAdminCommentDto>>> GetCommentsAsync(Guid? postId) => SuccessAsync(service.GetCommentsAsync(postId));

    [HttpGet("comments/page")]
    public Task<ApiResponse<PageResult<BlogAdminCommentDto>>> GetCommentsPageAsync([FromQuery] BlogAdminCommentQuery input) =>
        SuccessAsync(service.GetCommentsPageAsync(input));

    [HttpDelete("comments/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCommentAsync(Guid id) => SuccessAsync(service.DeleteCommentAsync(id));

    [HttpGet("tags")]
    public Task<ApiResponse<List<BlogAdminTagDto>>> GetTagsAsync() => SuccessAsync(service.GetTagsAsync());

    [HttpPost("tags/save")]
    public Task<ApiResponse<Guid>> SaveTagAsync(SaveBlogTagInput input) => SuccessAsync(service.SaveTagAsync(input));

    [HttpDelete("tags/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteTagAsync(Guid id) => SuccessAsync(service.DeleteTagAsync(id));
}
