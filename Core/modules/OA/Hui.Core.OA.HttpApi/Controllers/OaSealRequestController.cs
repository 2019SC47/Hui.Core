using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa/seals")]
public class OaSealController(OaSealRequestService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<List<OaSealOptionDto>>> GetListAsync() =>
        SuccessAsync(service.GetSealOptionsAsync(GetUserId()));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}

[Authorize]
[ApiController]
[Route("api/v1/oa/seal-requests")]
public class OaSealRequestController(OaSealRequestService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<OaSealRequestDto>>> GetListAsync([FromQuery] OaSealRequestQuery input) =>
        SuccessAsync(service.GetListAsync(GetUserId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaSealRequestDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetUserId(), id));

    [HttpPost("save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveOaSealRequestInput input) =>
        SuccessAsync(service.SaveAsync(GetUserId(), input));

    [HttpPost("{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitAsync(Guid id, SubmitOaSealRequestInput input) =>
        SuccessAsync(service.SubmitAsync(GetUserId(), id, input));

    [HttpPost("{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id) =>
        SuccessAsync(service.CancelAsync(GetUserId(), id));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
