using Hui.Core.Paging;
using Hui.Core.Space.Posts;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Space.Controllers;

[ApiController]
[Route("api/v1/space")]
public class SpaceController(SpaceService service) : AbpControllerBase
{
    [HttpGet("posts")]
    public Task<PageResult<SpacePostDto>> GetPostsAsync([FromQuery] SpacePostQuery input) => service.GetListAsync(input, TryGetUserId());

    [HttpGet("posts/{id:guid}")]
    public async Task<ActionResult<SpacePostDetailDto>> GetPostAsync(Guid id)
    {
        var post = await service.GetAsync(id, TryGetUserId());
        return post == null
            ? Problem(statusCode: StatusCodes.Status404NotFound, title: "Not Found", detail: "动态不存在或无权查看。")
            : Ok(post);
    }

    [Authorize]
    [HttpPost("posts/save")]
    public Task<Guid> SavePostAsync(SaveSpacePostInput input) => service.SaveAsync(input, GetUserId());

    [Authorize]
    [HttpDelete("posts/{id:guid}")]
    public async Task<IActionResult> DeletePostAsync(Guid id)
    {
        await service.DeleteAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("posts/{postId:guid}/comments")]
    public Task<PageResult<SpaceCommentDto>> GetCommentsAsync(Guid postId, [FromQuery] SpaceCommentQuery input) => service.GetCommentsAsync(postId, input, TryGetUserId());

    [Authorize]
    [HttpPost("posts/{postId:guid}/comments")]
    public Task<Guid> AddCommentAsync(Guid postId, AddSpaceCommentInput input) => service.AddCommentAsync(postId, input, GetUserId());

    [Authorize]
    [HttpDelete("comments/{id:guid}")]
    public async Task<IActionResult> DeleteCommentAsync(Guid id)
    {
        await service.DeleteCommentAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPost("posts/{postId:guid}/like")]
    public Task<ToggleSpaceLikeDto> ToggleLikeAsync(Guid postId) => service.ToggleLikeAsync(postId, GetUserId());

    [Authorize]
    [HttpPost("posts/{postId:guid}/favorite")]
    public Task<ToggleSpaceFavoriteDto> ToggleFavoriteAsync(Guid postId) => service.ToggleFavoriteAsync(postId, GetUserId());

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
