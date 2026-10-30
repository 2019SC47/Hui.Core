using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.ServiceDesk.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/service-desk")]
public class ServiceDeskRequestController(IServiceDeskRequestService service) : BaseApiController
{
    [HttpPost("requests")]
    public Task<ApiResponse<ServiceDeskCreateResult>> CreateAsync(CreateServiceDeskRequestInput input) =>
        SuccessAsync(service.CreateAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("requests")]
    public Task<ApiResponse<PageResult<ServiceDeskRequestDto>>> GetRequestsAsync([FromQuery] ServiceDeskRequestQuery input) =>
        SuccessAsync(service.GetMineAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("requests/{id:guid}")]
    public async Task<ActionResult<ApiResponse<ServiceDeskRequestDto>>> GetRequestAsync(Guid id) =>
        SuccessOrNotFound(await service.GetMineAsync(GetOrgId(), GetUserId(), id));

    [HttpGet("requests/{id:guid}/notes")]
    public Task<ApiResponse<PageResult<ServiceDeskNoteDto>>> GetNotesAsync(Guid id, [FromQuery] PageRequest input) =>
        SuccessAsync(service.GetNotesAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
