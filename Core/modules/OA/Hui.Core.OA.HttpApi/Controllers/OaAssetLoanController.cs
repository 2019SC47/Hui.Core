using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa")]
public class OaAssetLoanController(OaAssetLoanService service) : BaseApiController
{
    [HttpGet("assets")]
    public Task<ApiResponse<List<OaAssetOptionDto>>> GetOptionsAsync() =>
        SuccessAsync(service.GetOptionsAsync(GetUserId()));

    [HttpGet("asset-loans")]
    public Task<ApiResponse<PageResult<OaAssetLoanDto>>> GetListAsync([FromQuery] OaAssetLoanQuery input) =>
        SuccessAsync(service.GetListAsync(GetUserId(), input));

    [HttpGet("asset-loans/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaAssetLoanDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetUserId(), id));

    [HttpPost("asset-loans/save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveOaAssetLoanInput input) =>
        SuccessAsync(service.SaveAsync(GetUserId(), input));

    [HttpPost("asset-loans/{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitAsync(Guid id, SubmitOaAssetLoanInput input) =>
        SuccessAsync(service.SubmitAsync(GetUserId(), id, input));

    [HttpPost("asset-loans/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id) =>
        SuccessAsync(service.CancelAsync(GetUserId(), id));

    [HttpPost("asset-loans/{id:guid}/borrow")]
    public Task<ApiResponse<object?>> BorrowAsync(Guid id, ConfirmOaAssetLoanInput input) =>
        SuccessAsync(service.BorrowAsync(GetUserId(), id, input));

    [HttpPost("asset-loans/{id:guid}/return")]
    public Task<ApiResponse<object?>> ReturnAsync(Guid id, ConfirmOaAssetLoanInput input) =>
        SuccessAsync(service.ReturnAsync(GetUserId(), id, input));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
