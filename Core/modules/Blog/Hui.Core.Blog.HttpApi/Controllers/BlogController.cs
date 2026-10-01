using Hui.Core.Blog.Posts;
using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Blog.Controllers;

[ApiController]
[Route("api/v1/blog")]
public class BlogController(BlogService service) : BaseApiController
{
    [HttpGet("posts")]
    public Task<ApiResponse<PageResult<BlogPostDto>>> GetPostsAsync([FromQuery] BlogPostQuery input) => SuccessAsync(service.GetListAsync(input));

    [Authorize]
    [HttpGet("mine")]
    public Task<ApiResponse<PageResult<BlogPostDto>>> GetMineAsync([FromQuery] BlogMineQuery input) =>
        SuccessAsync(service.GetMineAsync(input, GetUserId()));

    [Authorize]
    [HttpGet("favorites")]
    public Task<ApiResponse<PageResult<BlogFavoriteDto>>> GetFavoritesAsync([FromQuery] PageRequest input) =>
        SuccessAsync(service.GetFavoritesAsync(input, GetUserId()));

    [HttpGet("posts/{id:guid}")]
    public async Task<ActionResult<ApiResponse<BlogPostDetailDto>>> GetPostAsync(Guid id)
    {
        var post = await service.GetAsync(id, TryGetUserId());
        return SuccessOrNotFound(post);
    }

    [Authorize]
    [HttpPost("posts/save")]
    public Task<ApiResponse<Guid>> SavePostAsync(SaveBlogPostInput input) => SuccessAsync(service.SaveAsync(input, GetUserId()));

    [Authorize]
    [HttpDelete("posts/{id:guid}")]
    public Task<ApiResponse<object?>> DeletePostAsync(Guid id) => SuccessAsync(service.DeleteAsync(id, GetUserId()));

    [HttpGet("posts/{postId:guid}/comments")]
    public Task<ApiResponse<PageResult<BlogCommentDto>>> GetCommentsAsync(Guid postId, [FromQuery] BlogCommentQuery input) =>
        SuccessAsync(service.GetCommentsAsync(postId, input, TryGetUserId()));

    [Authorize]
    [HttpPost("posts/{postId:guid}/comments")]
    public Task<ApiResponse<Guid>> AddCommentAsync(Guid postId, AddBlogCommentInput input) =>
        SuccessAsync(service.AddCommentAsync(postId, input, GetUserId()));

    [Authorize]
    [HttpDelete("comments/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCommentAsync(Guid id) => SuccessAsync(service.DeleteCommentAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("comments/{id:guid}/like")]
    public Task<ApiResponse<ToggleBlogResultDto>> ToggleCommentLikeAsync(Guid id) =>
        SuccessAsync(service.ToggleCommentLikeAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("posts/{postId:guid}/like")]
    public Task<ApiResponse<ToggleBlogResultDto>> ToggleLikeAsync(Guid postId) => SuccessAsync(service.ToggleLikeAsync(postId, GetUserId()));

    [Authorize]
    [HttpPost("posts/{postId:guid}/favorite")]
    public Task<ApiResponse<ToggleBlogResultDto>> ToggleFavoriteAsync(Guid postId) => SuccessAsync(service.ToggleFavoriteAsync(postId, GetUserId()));

    [HttpGet("tags")]
    public Task<ApiResponse<List<BlogTagDto>>> GetTagsAsync() => SuccessAsync(service.GetTagsAsync());

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
