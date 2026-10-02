using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa")]
public class OaVehicleRequestController(OaVehicleRequestService service) : BaseApiController
{
    [HttpGet("vehicles")]
    public Task<ApiResponse<List<OaVehicleOptionDto>>> GetOptionsAsync() =>
        SuccessAsync(service.GetOptionsAsync(GetUserId()));

    [HttpGet("vehicle-requests")]
    public Task<ApiResponse<PageResult<OaVehicleRequestDto>>> GetListAsync([FromQuery] OaVehicleRequestQuery input) =>
        SuccessAsync(service.GetListAsync(GetUserId(), input));

    [HttpGet("vehicle-requests/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaVehicleRequestDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetUserId(), id));

    [HttpPost("vehicle-requests/save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveOaVehicleRequestInput input) =>
        SuccessAsync(service.SaveAsync(GetUserId(), input));

    [HttpPost("vehicle-requests/{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitAsync(Guid id, SubmitOaVehicleRequestInput input) =>
        SuccessAsync(service.SubmitAsync(GetUserId(), id, input));

    [HttpPost("vehicle-requests/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id) =>
        SuccessAsync(service.CancelAsync(GetUserId(), id));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
