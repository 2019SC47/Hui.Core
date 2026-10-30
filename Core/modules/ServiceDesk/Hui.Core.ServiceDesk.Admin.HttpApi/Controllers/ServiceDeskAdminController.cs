using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Hui.Core.ServiceDesk;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ServiceDesk.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/service-desk")]
public class ServiceDeskAdminController(IServiceDeskAdminService service) : BaseApiController
{
    [HttpGet("requests")]
    public Task<ApiResponse<PageResult<ServiceDeskRequestDto>>> GetRequestsAsync([FromQuery] ServiceDeskRequestQuery input) =>
        SuccessAsync(service.GetRequestsAsync(GetOrgId(), input));

    [HttpGet("requests/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ServiceDeskRequestDto>>> GetRequestAsync(Guid id) =>
        SuccessOrNotFound(await service.GetRequestAsync(GetOrgId(), id));

    [HttpGet("handlers/options")]
    public Task<ApiResponse<PageResult<ServiceDeskHandlerDto>>> GetHandlersAsync([FromQuery] ServiceDeskHandlerQuery input) =>
        SuccessAsync(service.GetHandlersAsync(GetOrgId(), input));

    [HttpGet("requests/{id:guid}/notes")]
    public Task<ApiResponse<PageResult<ServiceDeskNoteDto>>> GetNotesAsync(Guid id, [FromQuery] PageRequest input) =>
        SuccessAsync(service.GetNotesAsync(GetOrgId(), id, input));

    [HttpPost("requests/{id:guid}/assign")]
    public Task<ApiResponse<ServiceDeskCommandResult>> AssignAsync(Guid id, AssignServiceDeskRequestInput input) =>
        SuccessAsync(service.AssignAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("requests/{id:guid}/notes")]
    public Task<ApiResponse<ServiceDeskCommandResult>> AddNoteAsync(Guid id, AddServiceDeskNoteInput input) =>
        SuccessAsync(service.AddNoteAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
