using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Video.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/video")]
public class VideoAdminController(VideoAdminService service) : BaseApiController
{
    [HttpGet("categories")]
    public Task<ApiResponse<List<VideoCategoryAdminDto>>> GetCategoriesAsync() => SuccessAsync(service.GetCategoriesAsync());

    [HttpPost("categories/save")]
    public Task<ApiResponse<Guid>> SaveCategoryAsync(SaveVideoCategoryInput input) => SuccessAsync(service.SaveCategoryAsync(input));

    [HttpDelete("categories/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCategoryAsync(Guid id) => SuccessAsync(service.DeleteCategoryAsync(id));

    [HttpGet("videos")]
    public Task<ApiResponse<PageResult<VideoAdminDto>>> GetVideosAsync([FromQuery] VideoAdminQuery input) => SuccessAsync(service.GetVideosAsync(input));

    [HttpPut("videos/{id:guid}/status")]
    public Task<ApiResponse<object?>> SetVideoStatusAsync(Guid id, SetVideoAdminStatusInput input) => SuccessAsync(service.SetVideoStatusAsync(id, input.Status));

    [HttpDelete("videos/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteVideoAsync(Guid id) => SuccessAsync(service.DeleteVideoAsync(id));

    [HttpGet("comments")]
    public Task<ApiResponse<PageResult<VideoCommentAdminDto>>> GetCommentsAsync([FromQuery] VideoCommentAdminQuery input) => SuccessAsync(service.GetCommentsAsync(input));

    [HttpPut("comments/{id:guid}/top")]
    public Task<ApiResponse<object?>> SetCommentTopAsync(Guid id, SetVideoCommentAdminTopInput input) => SuccessAsync(service.SetCommentTopAsync(id, input.IsTop));

    [HttpPost("comments/{id:guid}/status")]
    public Task<ApiResponse<object?>> SetCommentStatusAsync(Guid id, SetVideoCommentAdminStatusInput input) => SuccessAsync(service.SetCommentStatusAsync(id, input.Status));

    [HttpDelete("comments/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCommentAsync(Guid id) => SuccessAsync(service.DeleteCommentAsync(id));

    [HttpGet("danmaku")]
    public Task<ApiResponse<PageResult<VideoDanmakuAdminDto>>> GetDanmakuAsync([FromQuery] VideoDanmakuAdminQuery input) => SuccessAsync(service.GetDanmakuAsync(input));

    [HttpPut("danmaku/{id:guid}/enabled")]
    public Task<ApiResponse<object?>> SetDanmakuEnabledAsync(Guid id, SetVideoDanmakuEnabledInput input) => SuccessAsync(service.SetDanmakuEnabledAsync(id, input.Enabled));

    [HttpDelete("danmaku/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteDanmakuAsync(Guid id) => SuccessAsync(service.DeleteDanmakuAsync(id));
}
