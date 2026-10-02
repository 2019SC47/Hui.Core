using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.Space.Posts;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Space.Controllers;

[ApiController]
[Route("api/v1/space")]
public class SpaceController(SpaceService service) : BaseApiController
{
    [HttpGet("posts")]
    public Task<ApiResponse<PageResult<SpacePostDto>>> GetPostsAsync([FromQuery] SpacePostQuery input) => SuccessAsync(service.GetListAsync(input, TryGetUserId()));

    [HttpGet("posts/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SpacePostDetailDto>>> GetPostAsync(Guid id)
    {
        var post = await service.GetAsync(id, TryGetUserId());
        return post == null
            ? Problem(statusCode: StatusCodes.Status404NotFound, title: "Not Found", detail: "动态不存在或无权查看。")
            : Success(post);
    }

    [Authorize]
    [HttpPost("posts/save")]
    public Task<ApiResponse<Guid>> SavePostAsync(SaveSpacePostInput input) => SuccessAsync(service.SaveAsync(input, GetUserId()));

    [Authorize]
    [HttpDelete("posts/{id:guid}")]
    public Task<ApiResponse<object?>> DeletePostAsync(Guid id) => SuccessAsync(service.DeleteAsync(id, GetUserId()));

    [HttpGet("posts/{postId:guid}/comments")]
    public Task<ApiResponse<PageResult<SpaceCommentDto>>> GetCommentsAsync(Guid postId, [FromQuery] SpaceCommentQuery input) => SuccessAsync(service.GetCommentsAsync(postId, input, TryGetUserId()));

    [Authorize]
    [HttpPost("posts/{postId:guid}/comments")]
    public Task<ApiResponse<Guid>> AddCommentAsync(Guid postId, AddSpaceCommentInput input) => SuccessAsync(service.AddCommentAsync(postId, input, GetUserId()));

    [Authorize]
    [HttpDelete("comments/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCommentAsync(Guid id) => SuccessAsync(service.DeleteCommentAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("posts/{postId:guid}/like")]
    public Task<ApiResponse<ToggleSpaceLikeDto>> ToggleLikeAsync(Guid postId) => SuccessAsync(service.ToggleLikeAsync(postId, GetUserId()));

    [Authorize]
    [HttpPost("posts/{postId:guid}/favorite")]
    public Task<ApiResponse<ToggleSpaceFavoriteDto>> ToggleFavoriteAsync(Guid postId) => SuccessAsync(service.ToggleFavoriteAsync(postId, GetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
