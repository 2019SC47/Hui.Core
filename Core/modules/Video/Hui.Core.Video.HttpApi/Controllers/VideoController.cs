using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Video.Controllers;

[ApiController]
[Route("api/v1/videos")]
public class VideoController(VideoService service) : AbpControllerBase
{
    [HttpGet("categories")]
    public Task<List<VideoCategoryDto>> GetCategoriesAsync() => service.GetCategoriesAsync();

    [HttpGet]
    public Task<PageResult<VideoDto>> GetListAsync([FromQuery] VideoQuery input) => service.GetListAsync(input);

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<VideoDetailDto>> GetAsync(Guid id)
    {
        var item = await service.GetAsync(id, TryGetUserId());
        return item == null ? NotFound() : Ok(item);
    }

    [Authorize]
    [HttpGet("mine")]
    public Task<PageResult<VideoDto>> GetMineAsync([FromQuery] VideoMineQuery input) => service.GetMineAsync(input, GetUserId());

    [Authorize]
    [HttpGet("favorites")]
    public Task<PageResult<VideoFavoriteDto>> GetFavoritesAsync([FromQuery] PageRequest input) =>
        service.GetFavoritesAsync(input, GetUserId());

    [Authorize]
    [HttpPost("save")]
    public Task<Guid> SaveAsync(SaveVideoInput input) => service.SaveAsync(input, GetUserId());

    [Authorize]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id, GetUserId());
        return NoContent();
    }

    [HttpPost("{id:guid}/play")]
    public async Task<IActionResult> AddPlayAsync(Guid id)
    {
        await service.AddPlayAsync(id);
        return NoContent();
    }

    [Authorize]
    [HttpPost("{id:guid}/progress")]
    public async Task<IActionResult> SaveProgressAsync(Guid id, SaveVideoProgressInput input)
    {
        await service.SaveProgressAsync(id, input, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPost("{id:guid}/like")]
    public Task<ToggleVideoResultDto> ToggleLikeAsync(Guid id) => service.ToggleLikeAsync(id, GetUserId());

    [Authorize]
    [HttpPost("{id:guid}/favorite")]
    public Task<ToggleVideoResultDto> ToggleFavoriteAsync(Guid id) => service.ToggleFavoriteAsync(id, GetUserId());

    [HttpGet("{id:guid}/comments")]
    public Task<PageResult<VideoCommentDto>> GetCommentsAsync(Guid id, [FromQuery] VideoCommentQuery input) =>
        service.GetCommentsAsync(id, input, TryGetUserId());

    [Authorize]
    [HttpPost("{id:guid}/comments")]
    public Task<VideoCommentDto> AddCommentAsync(Guid id, AddVideoCommentInput input) => service.AddCommentAsync(id, input, GetUserId());

    [Authorize]
    [HttpDelete("comments/{id:guid}")]
    public async Task<IActionResult> DeleteCommentAsync(Guid id)
    {
        await service.DeleteCommentAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPost("comments/{id:guid}/like")]
    public Task<ToggleVideoResultDto> ToggleCommentLikeAsync(Guid id) => service.ToggleCommentLikeAsync(id, GetUserId());

    [Authorize]
    [HttpPut("comments/{id:guid}/top")]
    public async Task<IActionResult> SetCommentTopAsync(Guid id, SetVideoCommentTopInput input)
    {
        await service.SetCommentTopAsync(id, input, GetUserId());
        return NoContent();
    }

    [HttpGet("{id:guid}/danmaku")]
    public Task<List<VideoDanmakuDto>> GetDanmakuAsync(Guid id) => service.GetDanmakuAsync(id);

    [Authorize]
    [HttpPost("{id:guid}/danmaku")]
    public Task<VideoDanmakuDto> AddDanmakuAsync(Guid id, AddVideoDanmakuInput input) => service.AddDanmakuAsync(id, input, GetUserId());

    [Authorize]
    [HttpDelete("danmaku/{id:guid}")]
    public async Task<IActionResult> DeleteDanmakuAsync(Guid id)
    {
        await service.DeleteDanmakuAsync(id, GetUserId());
        return NoContent();
    }

    [Authorize]
    [HttpPut("{id:guid}/danmaku-enabled")]
    public async Task<IActionResult> SetDanmakuEnabledAsync(Guid id, SetDanmakuEnabledInput input)
    {
        await service.SetDanmakuEnabledAsync(id, input.Enabled, GetUserId());
        return NoContent();
    }

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();
    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
