using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.AspNetCore.Mvc;

namespace Hui.Core.Podcast.Controllers;

[ApiController]
[Route("api/v1/podcasts")]
public class PodcastController(PodcastService service) : AbpControllerBase
{
    [HttpGet("categories")]
    public Task<List<PodcastCategoryDto>> GetCategoriesAsync() => service.GetCategoriesAsync();

    [HttpGet]
    public Task<PageResult<PodcastDto>> GetListAsync([FromQuery] PodcastQuery input) => service.GetListAsync(input, TryGetUserId());

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<PodcastDetailDto>> GetAsync(Guid id)
    {
        var item = await service.GetAsync(id, TryGetUserId());
        return item == null ? NotFound() : Ok(item);
    }

    [HttpGet("{id:guid}/episodes")]
    public Task<PageResult<PodcastEpisodeDto>> GetEpisodesAsync(Guid id, [FromQuery] PodcastEpisodeQuery input) =>
        service.GetEpisodesAsync(id, input, TryGetUserId());

    [Authorize]
    [HttpPost("save")]
    public Task<Guid> SaveAsync(SavePodcastInput input) => service.SaveAsync(input, GetUserId());

    [Authorize]
    [HttpPost("{id:guid}/episodes/save")]
    public Task<Guid> SaveEpisodeAsync(Guid id, SavePodcastEpisodeInput input) => service.SaveEpisodeAsync(id, input, GetUserId());

    [Authorize]
    [HttpDelete("{id:guid}/episodes/{episodeId:guid}")]
    public async Task<IActionResult> DeleteEpisodeAsync(Guid id, Guid episodeId)
    {
        await service.DeleteEpisodeAsync(id, episodeId, GetUserId());
        return NoContent();
    }

    [HttpPost("episodes/{id:guid}/play")]
    public async Task<IActionResult> AddEpisodePlayAsync(Guid id)
    {
        await service.AddEpisodePlayAsync(id);
        return NoContent();
    }

    [Authorize]
    [HttpPost("{id:guid}/subscribe")]
    public Task<TogglePodcastSubscribeDto> ToggleSubscribeAsync(Guid id) => service.ToggleSubscribeAsync(id, GetUserId());

    [Authorize]
    [HttpGet("subscriptions")]
    public Task<PageResult<PodcastDto>> GetSubscriptionsAsync([FromQuery] PageRequest input) => service.GetSubscriptionsAsync(input, GetUserId());

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();
    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
