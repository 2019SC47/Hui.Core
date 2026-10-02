using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa")]
public class OaVisitorRequestController(OaVisitorRequestService service) : BaseApiController
{
    [HttpGet("visitor-hosts")]
    public Task<ApiResponse<List<OaVisitorHostOptionDto>>> GetHostsAsync() =>
        SuccessAsync(service.GetHostsAsync(GetUserId()));

    [HttpGet("visitor-requests")]
    public Task<ApiResponse<PageResult<OaVisitorRequestDto>>> GetListAsync([FromQuery] OaVisitorRequestQuery input) =>
        SuccessAsync(service.GetListAsync(GetUserId(), input));

    [HttpGet("visitor-requests/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaVisitorRequestDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetUserId(), id));

    [HttpPost("visitor-requests/save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveOaVisitorRequestInput input) =>
        SuccessAsync(service.SaveAsync(GetUserId(), input));

    [HttpPost("visitor-requests/{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitAsync(Guid id, SubmitOaVisitorRequestInput input) =>
        SuccessAsync(service.SubmitAsync(GetUserId(), id, input));

    [HttpPost("visitor-requests/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id) =>
        SuccessAsync(service.CancelAsync(GetUserId(), id));

    private Guid GetUserId() =>
        Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id)
            ? id
            : throw new UnauthorizedAccessException();
}
