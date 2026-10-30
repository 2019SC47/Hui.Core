using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.WMS.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/wms/mobile")]
public sealed class WmsMobileController(IWmsMobilePutawayService service) : BaseApiController
{
    [HttpGet("putaway-tasks")]
    public Task<ApiResponse<PageResult<WmsMobilePutawayTaskDto>>> GetTasksAsync([FromQuery] WmsMobilePutawayQuery input) =>
        SuccessAsync(service.GetTasksAsync(GetOrgId(), input));

    [HttpGet("putaway-tasks/{id:guid}")]
    public async Task<ActionResult<ApiResponse<WmsMobilePutawayTaskDetailDto>>> GetTaskAsync(Guid id) =>
        SuccessOrNotFound(await service.GetTaskAsync(GetOrgId(), id));

    [HttpPut("putaway-tasks/{id:guid}/draft")]
    public Task<ApiResponse<WmsPutawayDraftSavedDto>> SaveDraftAsync(Guid id, [FromBody] SaveWmsPutawayDraftInput input) =>
        SuccessAsync(service.SaveDraftAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
