using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/oa")]
public class OaCertificateLoanController(OaCertificateLoanService service) : BaseApiController
{
    [HttpGet("certificates")]
    public Task<ApiResponse<List<OaCertificateOptionDto>>> GetOptionsAsync() =>
        SuccessAsync(service.GetOptionsAsync(GetUserId()));

    [HttpGet("certificate-loans")]
    public Task<ApiResponse<PageResult<OaCertificateLoanDto>>> GetListAsync([FromQuery] OaCertificateLoanQuery input) =>
        SuccessAsync(service.GetListAsync(GetUserId(), input));

    [HttpGet("certificate-loans/{id:guid}")]
    public async Task<ActionResult<ApiResponse<OaCertificateLoanDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetUserId(), id));

    [HttpPost("certificate-loans/save")]
    public Task<ApiResponse<Guid>> SaveAsync(SaveOaCertificateLoanInput input) =>
        SuccessAsync(service.SaveAsync(GetUserId(), input));

    [HttpPost("certificate-loans/{id:guid}/submit")]
    public Task<ApiResponse<Guid>> SubmitAsync(Guid id, SubmitOaCertificateLoanInput input) =>
        SuccessAsync(service.SubmitAsync(GetUserId(), id, input));

    [HttpPost("certificate-loans/{id:guid}/cancel")]
    public Task<ApiResponse<object?>> CancelAsync(Guid id) =>
        SuccessAsync(service.CancelAsync(GetUserId(), id));

    [HttpPost("certificate-loans/{id:guid}/borrow")]
    public Task<ApiResponse<object?>> BorrowAsync(Guid id, ConfirmOaCertificateLoanInput input) =>
        SuccessAsync(service.BorrowAsync(GetUserId(), id, input));

    [HttpPost("certificate-loans/{id:guid}/return")]
    public Task<ApiResponse<object?>> ReturnAsync(Guid id, ConfirmOaCertificateLoanInput input) =>
        SuccessAsync(service.ReturnAsync(GetUserId(), id, input));

    private Guid GetUserId()
    {
        var value = User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(value, out var userId) ? userId : throw new UnauthorizedAccessException();
    }
}
