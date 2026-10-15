using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Game.Controllers;

[ApiController]
[Route("api/v1/mods")]
public class ModController(ModService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<ModSummaryDto>>> GetListAsync([FromQuery] ModQueryInput input) =>
        SuccessAsync(service.GetListAsync(input, TryGetUserId()));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<ModDetailDto>>> GetAsync(Guid id)
    {
        var mod = await service.GetAsync(id, TryGetUserId());
        return SuccessOrNotFound(mod);
    }

    [Authorize]
    [HttpGet("mine")]
    public Task<ApiResponse<PageResult<ModSummaryDto>>> GetMyModsAsync([FromQuery] PageRequest input) =>
        SuccessAsync(service.GetMyModsAsync(GetUserId(), input));

    [Authorize]
    [HttpPost]
    public Task<ApiResponse<Guid>> CreateAsync([FromBody] CreateModInput input) =>
        SuccessAsync(service.CreateAsync(GetUserId(), input));

    [Authorize]
    [HttpPut("{id:guid}")]
    public async Task<ApiResponse<object?>> UpdateAsync(Guid id, [FromBody] UpdateModInput input)
    {
        await service.UpdateAsync(id, GetUserId(), input);
        return Success();
    }

    [Authorize]
    [HttpPost("{id:guid}/publish")]
    public async Task<ApiResponse<object?>> PublishAsync(Guid id)
    {
        await service.PublishAsync(id, GetUserId());
        return Success();
    }

    [Authorize]
    [HttpPost("{id:guid}/versions")]
    public Task<ApiResponse<Guid>> CreateVersionAsync(Guid id, [FromBody] CreateModVersionInput input) =>
        SuccessAsync(service.CreateVersionAsync(id, GetUserId(), input));

    [HttpGet("{id:guid}/versions/{versionId:guid}/download")]
    public async Task<IActionResult> DownloadVersionAsync(Guid id, Guid versionId)
    {
        var (stream, contentType, fileName) = await service.DownloadVersionAsync(id, versionId, TryGetUserId());
        return File(stream, contentType, fileName, enableRangeProcessing: true);
    }

    [Authorize]
    [HttpPost("{id:guid}/subscribe")]
    public async Task<ApiResponse<object?>> SubscribeAsync(Guid id)
    {
        await service.SubscribeAsync(id, GetUserId());
        return Success();
    }

    [Authorize]
    [HttpDelete("{id:guid}/subscribe")]
    public async Task<ApiResponse<object?>> UnsubscribeAsync(Guid id)
    {
        await service.UnsubscribeAsync(id, GetUserId());
        return Success();
    }

    private Guid GetUserId() => TryGetUserId() ?? throw new UnauthorizedAccessException();

    private Guid? TryGetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : null;
    }
}
