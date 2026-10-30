using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.SRM.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/srm")]
public sealed class SrmAdminController(ISrmAdminService service) : BaseApiController
{
    [HttpGet("qualifications")]
    public Task<ApiResponse<PageResult<SrmQualificationDto>>> GetQualificationsAsync([FromQuery] SrmQualificationQuery input) =>
        SuccessAsync(service.GetQualificationsAsync(GetOrgId(), input));

    [HttpGet("qualifications/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SrmQualificationDetailDto>>> GetQualificationAsync(Guid id) =>
        SuccessOrNotFound(await service.GetQualificationAsync(GetOrgId(), id));

    [HttpPost("qualifications/save")]
    public Task<ApiResponse<SrmQualificationCommandResult>> SaveQualificationAsync([FromBody] SaveQualificationInput input) =>
        SuccessAsync(service.SaveQualificationAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("suppliers/options")]
    public Task<ApiResponse<List<SrmSupplierOptionDto>>> GetSupplierOptionsAsync([FromQuery] string? keyword) =>
        SuccessAsync(service.GetSupplierOptionsAsync(GetOrgId(), keyword));

    [HttpGet("review-drafts")]
    public Task<ApiResponse<PageResult<SrmReviewDraftDto>>> GetReviewDraftsAsync([FromQuery] SrmReviewDraftQuery input) =>
        SuccessAsync(service.GetReviewDraftsAsync(GetOrgId(), input));

    [HttpGet("review-drafts/{id:guid}")]
    public async Task<ActionResult<ApiResponse<SrmReviewDraftDto>>> GetReviewDraftAsync(Guid id) =>
        SuccessOrNotFound(await service.GetReviewDraftAsync(GetOrgId(), id));

    [HttpPost("review-drafts/save")]
    public Task<ApiResponse<SrmReviewDraftDto>> SaveReviewDraftAsync([FromBody] SaveReviewDraftInput input) =>
        SuccessAsync(service.SaveReviewDraftAsync(GetOrgId(), GetUserId(), input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
