using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Game.Admin.Controllers;

[ApiController]
[Route("api/v1/admin/mods")]
[Authorize]
public class ModAdminController(ModAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<ModAdminItemDto>>> GetListAsync([FromQuery] ModAdminQueryInput input) =>
        SuccessAsync(service.GetListAsync(input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<ModAdminDetailDto>>> GetAsync(Guid id)
    {
        var mod = await service.GetAsync(id);
        return SuccessOrNotFound(mod);
    }

    [HttpPost("{id:guid}/status")]
    public async Task<ApiResponse<object?>> ChangeStatusAsync(Guid id, [FromBody] ChangeModStatusInput input)
    {
        await service.ChangeStatusAsync(id, GetUserId(), input);
        return Success();
    }

    [HttpGet("{id:guid}/versions/{versionId:guid}/download")]
    public async Task<IActionResult> DownloadVersionAsync(Guid id, Guid versionId)
    {
        var (stream, contentType, fileName) = await service.DownloadVersionAsync(id, versionId, GetUserId());
        return File(stream, contentType, fileName, enableRangeProcessing: true);
    }

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
