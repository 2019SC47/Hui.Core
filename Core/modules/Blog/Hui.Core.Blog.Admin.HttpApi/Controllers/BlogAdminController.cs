using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Blog.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/blog")]
public class BlogAdminController(BlogAdminService service) : AbpControllerBase
{
    [HttpGet("posts")]
    public Task<PageResult<BlogAdminPostDto>> GetPostsAsync([FromQuery] BlogAdminPostQuery input) => service.GetPostsAsync(input);

    [HttpPut("posts/{id:guid}/status")]
    public Task ChangeStatusAsync(Guid id, ChangeBlogStatusInput input) => service.ChangeStatusAsync(id, input.Status);

    [HttpDelete("posts/{id:guid}")]
    public async Task<IActionResult> DeletePostAsync(Guid id)
    {
        await service.DeletePostAsync(id);
        return NoContent();
    }

    [HttpGet("comments")]
    public Task<List<BlogAdminCommentDto>> GetCommentsAsync(Guid? postId) => service.GetCommentsAsync(postId);

    [HttpGet("comments/page")]
    public Task<PageResult<BlogAdminCommentDto>> GetCommentsPageAsync([FromQuery] BlogAdminCommentQuery input) =>
        service.GetCommentsPageAsync(input);

    [HttpDelete("comments/{id:guid}")]
    public async Task<IActionResult> DeleteCommentAsync(Guid id)
    {
        await service.DeleteCommentAsync(id);
        return NoContent();
    }

    [HttpGet("tags")]
    public Task<List<BlogAdminTagDto>> GetTagsAsync() => service.GetTagsAsync();

    [HttpPost("tags/save")]
    public Task<Guid> SaveTagAsync(SaveBlogTagInput input) => service.SaveTagAsync(input);

    [HttpDelete("tags/{id:guid}")]
    public async Task<IActionResult> DeleteTagAsync(Guid id)
    {
        await service.DeleteTagAsync(id);
        return NoContent();
    }
}
