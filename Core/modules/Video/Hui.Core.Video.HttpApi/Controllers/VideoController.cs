using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Video.Controllers;

[ApiController]
[Route("api/v1/videos")]
public class VideoController(VideoService service) : BaseApiController
{
    [HttpGet("categories")]
    public Task<ApiResponse<List<VideoCategoryDto>>> GetCategoriesAsync() => SuccessAsync(service.GetCategoriesAsync());

    [HttpGet]
    public Task<ApiResponse<PageResult<VideoDto>>> GetListAsync([FromQuery] VideoQuery input) => SuccessAsync(service.GetListAsync(input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<VideoDetailDto>>> GetAsync(Guid id)
    {
        var item = await service.GetAsync(id, TryGetUserId());
        return SuccessOrNotFound(item);
    }

    [Authorize]
    [HttpGet("mine")]
    public Task<ApiResponse<PageResult<VideoDto>>> GetMineAsync([FromQuery] VideoMineQuery input) => SuccessAsync(service.GetMineAsync(input, GetUserId()));

    [Authorize]
    [HttpGet("favorites")]
    public Task<ApiResponse<PageResult<VideoFavoriteDto>>> GetFavoritesAsync([FromQuery] PageRequest input) =>
        SuccessAsync(service.GetFavoritesAsync(input, GetUserId()));

    [Authorize]
    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveVideoInput input) => SuccessAsync(service.SaveAsync(input, GetUserId()));

    [Authorize]
    [HttpDelete("{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id, GetUserId()));

    [HttpPost("{id:guid}/play")]
    public Task<ApiResponse<object?>> AddPlayAsync(Guid id) => SuccessAsync(service.AddPlayAsync(id));

    [Authorize]
    [HttpPost("{id:guid}/progress")]
    public Task<ApiResponse<object?>> SaveProgressAsync(Guid id, SaveVideoProgressInput input) => SuccessAsync(service.SaveProgressAsync(id, input, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/like")]
    public Task<ApiResponse<ToggleVideoResultDto>> ToggleLikeAsync(Guid id) => SuccessAsync(service.ToggleLikeAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/favorite")]
    public Task<ApiResponse<ToggleVideoResultDto>> ToggleFavoriteAsync(Guid id) => SuccessAsync(service.ToggleFavoriteAsync(id, GetUserId()));

    [HttpGet("{id:guid}/comments")]
    public Task<ApiResponse<PageResult<VideoCommentDto>>> GetCommentsAsync(Guid id, [FromQuery] VideoCommentQuery input) =>
        SuccessAsync(service.GetCommentsAsync(id, input, TryGetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/comments")]
    public Task<ApiResponse<VideoCommentDto>> AddCommentAsync(Guid id, AddVideoCommentInput input) => SuccessAsync(service.AddCommentAsync(id, input, GetUserId()));

    [Authorize]
    [HttpDelete("comments/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCommentAsync(Guid id) => SuccessAsync(service.DeleteCommentAsync(id, GetUserId()));

    [Authorize]
    [HttpPost("comments/{id:guid}/like")]
    public Task<ApiResponse<ToggleVideoResultDto>> ToggleCommentLikeAsync(Guid id) => SuccessAsync(service.ToggleCommentLikeAsync(id, GetUserId()));

    [Authorize]
    [HttpPut("comments/{id:guid}/top")]
    public Task<ApiResponse<object?>> SetCommentTopAsync(Guid id, SetVideoCommentTopInput input) => SuccessAsync(service.SetCommentTopAsync(id, input, GetUserId()));

    [HttpGet("{id:guid}/danmaku")]
    public Task<ApiResponse<List<VideoDanmakuDto>>> GetDanmakuAsync(Guid id) => SuccessAsync(service.GetDanmakuAsync(id));

    [Authorize]
    [HttpPost("{id:guid}/danmaku")]
    public Task<ApiResponse<VideoDanmakuDto>> AddDanmakuAsync(Guid id, AddVideoDanmakuInput input) => SuccessAsync(service.AddDanmakuAsync(id, input, GetUserId()));

    [Authorize]
    [HttpDelete("danmaku/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteDanmakuAsync(Guid id) => SuccessAsync(service.DeleteDanmakuAsync(id, GetUserId()));

    [Authorize]
    [HttpPut("{id:guid}/danmaku-enabled")]
    public Task<ApiResponse<object?>> SetDanmakuEnabledAsync(Guid id, SetDanmakuEnabledInput input) => SuccessAsync(service.SetDanmakuEnabledAsync(id, input.Enabled, GetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();
    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
