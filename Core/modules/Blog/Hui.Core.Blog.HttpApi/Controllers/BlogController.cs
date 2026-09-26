using Hui.Core.Blog.Posts;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Blog.Controllers;

[ApiController]
[Route("api/v1/blog")]
public class BlogController(BlogService service) : AbpControllerBase
{
    [HttpGet("posts")]
    public Task<PageResult<BlogPostDto>> GetPostsAsync([FromQuery] BlogPostQuery input) => service.GetListAsync(input);

    [Authorize]
    [HttpGet("mine")]
    public Task<PageResult<BlogPostDto>> GetMineAsync([FromQuery] BlogMineQuery input) =>
        service.GetMineAsync(input, GetUserId());

    [Authorize]
    [HttpGet("favorites")]
    public Task<PageResult<BlogFavoriteDto>> GetFavoritesAsync([FromQuery] PageRequest input) =>
        service.GetFavoritesAsync(input, GetUserId());

    [HttpGet("posts/{id:guid}")]
    public async Task<ActionResult<BlogPostDetailDto>> GetPostAsync(Guid id)
    {
        var post = await service.GetAsync(id, TryGetUserId());
        return post == null ? NotFound() : Ok(post);
    }

    [Authorize]
    [HttpPost("posts/save")]
    public Task<Guid> SavePostAsync(SaveBlogPostInput input) => service.SaveAsync(input, GetUserId());

    [Authorize]
    [HttpDelete("posts/{id:guid}")]
    public async Task<IActionResult> DeletePostAsync(Guid id)
    {
        await service.DeleteAsync(id, GetUserId());
        return NoContent();
    }

    [HttpGet("posts/{postId:guid}/comments")]
    public Task<PageResult<BlogCommentDto>> GetCommentsAsync(Guid postId, [FromQuery] BlogCommentQuery input) =>
        service.GetCommentsAsync(postId, input, TryGetUserId());

    [Authorize]
    [HttpPost("posts/{postId:guid}/comments")]
    public Task<Guid> AddCommentAsync(Guid postId, AddBlogCommentInput input) =>
        service.AddCommentAsync(postId, input, GetUserId());

    [Authorize]
    [HttpDelete("comments/{id:guid}")]
    public async Task<IActionResult> DeleteCommentAsync(Guid id)
    {
        await service.DeleteCommentAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPost("comments/{id:guid}/like")]
    public Task<ToggleBlogResultDto> ToggleCommentLikeAsync(Guid id) =>
        service.ToggleCommentLikeAsync(id, GetUserId());

    [Authorize]
    [HttpPost("posts/{postId:guid}/like")]
    public Task<ToggleBlogResultDto> ToggleLikeAsync(Guid postId) => service.ToggleLikeAsync(postId, GetUserId());

    [Authorize]
    [HttpPost("posts/{postId:guid}/favorite")]
    public Task<ToggleBlogResultDto> ToggleFavoriteAsync(Guid postId) => service.ToggleFavoriteAsync(postId, GetUserId());

    [HttpGet("tags")]
    public Task<List<BlogTagDto>> GetTagsAsync() => service.GetTagsAsync();

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
