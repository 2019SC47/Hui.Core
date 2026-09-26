using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Space.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/space")]
public class SpaceAdminController(SpaceAdminService service) : AbpControllerBase
{
    [HttpGet("posts")]
    public Task<PageResult<SpaceAdminPostDto>> GetPostsAsync([FromQuery] SpaceAdminPostQuery input) => service.GetPostsAsync(input);

    [HttpDelete("posts/{id:guid}")]
    public async Task<IActionResult> DeletePostAsync(Guid id)
    {
        await service.DeletePostAsync(id);
        return NoContent();
    }

    [HttpGet("comments")]
    public Task<List<SpaceAdminCommentDto>> GetCommentsAsync(Guid? postId) => service.GetCommentsAsync(postId);

    [HttpGet("comments/page")]
    public Task<PageResult<SpaceAdminCommentDto>> GetCommentsPageAsync([FromQuery] SpaceAdminCommentQuery input) =>
        service.GetCommentsPageAsync(input);

    [HttpDelete("comments/{id:guid}")]
    public async Task<IActionResult> DeleteCommentAsync(Guid id)
    {
        await service.DeleteCommentAsync(id);
        return NoContent();
    }
}
