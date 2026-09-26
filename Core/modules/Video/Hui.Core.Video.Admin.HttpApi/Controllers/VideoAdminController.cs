using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Video.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/video")]
public class VideoAdminController(VideoAdminService service) : AbpControllerBase
{
    [HttpGet("categories")]
    public Task<List<VideoCategoryAdminDto>> GetCategoriesAsync() => service.GetCategoriesAsync();

    [HttpPost("categories/save")]
    public Task<Guid> SaveCategoryAsync(SaveVideoCategoryInput input) => service.SaveCategoryAsync(input);

    [HttpDelete("categories/{id:guid}")]
    public async Task<IActionResult> DeleteCategoryAsync(Guid id)
    {
        await service.DeleteCategoryAsync(id);
        return NoContent();
    }

    [HttpGet("videos")]
    public Task<PageResult<VideoAdminDto>> GetVideosAsync([FromQuery] VideoAdminQuery input) => service.GetVideosAsync(input);

    [HttpPut("videos/{id:guid}/status")]
    public async Task<IActionResult> SetVideoStatusAsync(Guid id, SetVideoAdminStatusInput input)
    {
        await service.SetVideoStatusAsync(id, input.Status);
        return NoContent();
    }

    [HttpDelete("videos/{id:guid}")]
    public async Task<IActionResult> DeleteVideoAsync(Guid id)
    {
        await service.DeleteVideoAsync(id);
        return NoContent();
    }

    [HttpGet("comments")]
    public Task<PageResult<VideoCommentAdminDto>> GetCommentsAsync([FromQuery] VideoCommentAdminQuery input) => service.GetCommentsAsync(input);

    [HttpPut("comments/{id:guid}/top")]
    public async Task<IActionResult> SetCommentTopAsync(Guid id, SetVideoCommentAdminTopInput input)
    {
        await service.SetCommentTopAsync(id, input.IsTop);
        return NoContent();
    }

    [HttpPost("comments/{id:guid}/status")]
    public async Task<IActionResult> SetCommentStatusAsync(Guid id, SetVideoCommentAdminStatusInput input)
    {
        await service.SetCommentStatusAsync(id, input.Status);
        return NoContent();
    }

    [HttpDelete("comments/{id:guid}")]
    public async Task<IActionResult> DeleteCommentAsync(Guid id)
    {
        await service.DeleteCommentAsync(id);
        return NoContent();
    }

    [HttpGet("danmaku")]
    public Task<PageResult<VideoDanmakuAdminDto>> GetDanmakuAsync([FromQuery] VideoDanmakuAdminQuery input) => service.GetDanmakuAsync(input);

    [HttpPut("danmaku/{id:guid}/enabled")]
    public async Task<IActionResult> SetDanmakuEnabledAsync(Guid id, SetVideoDanmakuEnabledInput input)
    {
        await service.SetDanmakuEnabledAsync(id, input.Enabled);
        return NoContent();
    }

    [HttpDelete("danmaku/{id:guid}")]
    public async Task<IActionResult> DeleteDanmakuAsync(Guid id)
    {
        await service.DeleteDanmakuAsync(id);
        return NoContent();
    }
}
