using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa")]
public class OaSupplyRequestController(OaSupplyRequestService service) : BaseApiController
{
    [HttpGet("supplies")]
    public Task<ApiResponse<List<OaSupplyOptionDto>>> GetOptionsAsync() =>
        SuccessAsync(service.GetOptionsAsync(GetUserId()));

    [HttpGet("supply-requests")]
    public Task<ApiResponse<PageResult<OaSupplyRequestDto>>> GetListAsync([FromQuery] OaSupplyRequestQuery input) =>
        SuccessAsync(service.GetListAsync(GetUserId(), input));

    [HttpGet("supply-requests/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaSupplyRequestDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetUserId(), id));

    [HttpPost("supply-requests/save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveOaSupplyRequestInput input) =>
        SuccessAsync(service.SaveAsync(GetUserId(), input));

    [HttpPost("supply-requests/{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitAsync(Guid id, SubmitOaSupplyRequestInput input) =>
        SuccessAsync(service.SubmitAsync(GetUserId(), id, input));

    [HttpPost("supply-requests/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id) =>
        SuccessAsync(service.CancelAsync(GetUserId(), id));

    private Guid GetUserId() =>
        Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id)
            ? id
            : throw new UnauthorizedAccessException();
}
