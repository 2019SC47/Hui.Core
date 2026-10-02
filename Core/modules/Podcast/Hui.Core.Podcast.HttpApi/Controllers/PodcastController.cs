using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Podcast.Controllers;

[ApiController]
[Route("api/v1/podcasts")]
public class PodcastController(PodcastService service) : BaseApiController
{
    [HttpGet("categories")]
    public Task<ApiResponse<List<PodcastCategoryDto>>> GetCategoriesAsync() => SuccessAsync(service.GetCategoriesAsync());

    [HttpGet]
    public Task<ApiResponse<PageResult<PodcastDto>>> GetListAsync([FromQuery] PodcastQuery input) => SuccessAsync(service.GetListAsync(input, TryGetUserId()));

    [Authorize]
    [HttpGet("mine")]
    public Task<ApiResponse<PageResult<PodcastDto>>> GetMineAsync([FromQuery] PodcastQuery input) =>
        SuccessAsync(service.GetMineAsync(input, GetUserId()));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<PodcastDetailDto>>> GetAsync(Guid id)
    {
        var item = await service.GetAsync(id, TryGetUserId());
        return SuccessOrNotFound(item);
    }

    [HttpGet("{id:guid}/episodes")]
    public Task<ApiResponse<PageResult<PodcastEpisodeDto>>> GetEpisodesAsync(Guid id, [FromQuery] PodcastEpisodeQuery input) =>
        SuccessAsync(service.GetEpisodesAsync(id, input, TryGetUserId()));

    [HttpGet("{id:guid}/episodes/{episodeId:guid}")]
    public async Task<ActionResult<ApiResponse<PodcastEpisodeDto>>> GetEpisodeAsync(Guid id, Guid episodeId)
    {
        var item = await service.GetEpisodeAsync(id, episodeId, TryGetUserId());
        return SuccessOrNotFound(item);
    }

    [Authorize]
    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SavePodcastInput input) => SuccessAsync(service.SaveAsync(input, GetUserId()));

    [Authorize]
    [HttpPost("{id:guid}/episodes/save")]
    public Task<ApiResponse<Guid>> SaveEpisodeAsync(Guid id, SavePodcastEpisodeInput input) => SuccessAsync(service.SaveEpisodeAsync(id, input, GetUserId()));

    [Authorize]
    [HttpDelete("{id:guid}/episodes/{episodeId:guid}")]
    public Task<ApiResponse<object?>> DeleteEpisodeAsync(Guid id, Guid episodeId) => SuccessAsync(service.DeleteEpisodeAsync(id, episodeId, GetUserId()));

    [HttpPost("episodes/{id:guid}/play")]
    public Task<ApiResponse<object?>> AddEpisodePlayAsync(Guid id) => SuccessAsync(service.AddEpisodePlayAsync(id));

    [Authorize]
    [HttpPost("{id:guid}/subscribe")]
    public Task<ApiResponse<TogglePodcastSubscribeDto>> ToggleSubscribeAsync(Guid id) => SuccessAsync(service.ToggleSubscribeAsync(id, GetUserId()));

    [Authorize]
    [HttpGet("subscriptions")]
    public Task<ApiResponse<PageResult<PodcastDto>>> GetSubscriptionsAsync([FromQuery] PageRequest input) => SuccessAsync(service.GetSubscriptionsAsync(input, GetUserId()));

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();
    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
