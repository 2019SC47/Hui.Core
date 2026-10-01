using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Podcast.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/podcast")]
public class PodcastAdminController(PodcastAdminService service) : BaseApiController
{
    [HttpGet("categories")]
    public Task<ApiResponse<List<PodcastCategoryAdminDto>>> GetCategoriesAsync() => SuccessAsync(service.GetCategoriesAsync());

    [HttpPost("categories/save")]
    public Task<ApiResponse<Guid>> SaveCategoryAsync(SavePodcastCategoryInput input) => SuccessAsync(service.SaveCategoryAsync(input));

    [HttpDelete("categories/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteCategoryAsync(Guid id) => SuccessAsync(service.DeleteCategoryAsync(id));

    [HttpGet("podcasts")]
    public Task<ApiResponse<PageResult<PodcastAdminDto>>> GetListAsync([FromQuery] PodcastAdminQuery input) => SuccessAsync(service.GetListAsync(input));

    [HttpPut("podcasts/{id:guid}/status")]
    public Task<ApiResponse<object?>> SetStatusAsync(Guid id, SetPodcastAdminStatusInput input) => SuccessAsync(service.SetStatusAsync(id, input.Status));

    [HttpDelete("podcasts/{id:guid}")]
    public Task<ApiResponse<object?>> DeleteAsync(Guid id) => SuccessAsync(service.DeleteAsync(id));
}
