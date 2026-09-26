using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Podcast.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/podcast")]
public class PodcastAdminController(PodcastAdminService service) : AbpControllerBase
{
    [HttpGet("categories")]
    public Task<List<PodcastCategoryAdminDto>> GetCategoriesAsync() => service.GetCategoriesAsync();

    [HttpPost("categories/save")]
    public Task<Guid> SaveCategoryAsync(SavePodcastCategoryInput input) => service.SaveCategoryAsync(input);

    [HttpDelete("categories/{id:guid}")]
    public async Task<IActionResult> DeleteCategoryAsync(Guid id)
    {
        await service.DeleteCategoryAsync(id);
        return NoContent();
    }

    [HttpGet("podcasts")]
    public Task<PageResult<PodcastAdminDto>> GetListAsync([FromQuery] PodcastAdminQuery input) => service.GetListAsync(input);

    [HttpPut("podcasts/{id:guid}/status")]
    public async Task<IActionResult> SetStatusAsync(Guid id, SetPodcastAdminStatusInput input)
    {
        await service.SetStatusAsync(id, input.Status);
        return NoContent();
    }

    [HttpDelete("podcasts/{id:guid}")]
    public async Task<IActionResult> DeleteAsync(Guid id)
    {
        await service.DeleteAsync(id);
        return NoContent();
    }
}
