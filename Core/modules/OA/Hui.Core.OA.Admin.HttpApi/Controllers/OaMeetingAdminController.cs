using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/oa/meetings")]
public class OaMeetingAdminController(OaMeetingAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaMeetingAdminDto>>> GetListAsync([FromQuery] OaMeetingAdminQuery input) => SuccessAsync(service.GetListAsync(input));
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaMeetingAdminDto>>> GetAsync(Guid id) => SuccessOrNotFound(await service.GetAsync(id));
    [HttpPost("{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id, CancelOaMeetingAdminInput input) => SuccessAsync(service.CancelAsync(id, GetUserId(), input));
    [HttpGet("{id:guid}/actions")]
    public Task<ApiResponse<List<OaMeetingActionDto>>> GetActionsAsync(Guid id) => SuccessAsync(service.GetActionsAsync(id));

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
