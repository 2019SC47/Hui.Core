using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.Drawing.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/erp/drawings")]
public class DrawingAdminController(IDrawingAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<DrawingSheetDto>>> GetListAsync([FromQuery] DrawingQuery input) =>
        SuccessAsync(service.GetListAsync(GetOrgId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<DrawingSheetDetailDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetOrgId(), id));

    [HttpPost("save")]
    public Task<ApiResponse<DrawingCommandResult>> SaveAsync(SaveDrawingInput input) =>
        SuccessAsync(service.SaveAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("{id:guid}/revisions")]
    public Task<ApiResponse<DrawingCommandResult>> ReviseAsync(Guid id, ReviseDrawingInput input) =>
        SuccessAsync(service.ReviseAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
