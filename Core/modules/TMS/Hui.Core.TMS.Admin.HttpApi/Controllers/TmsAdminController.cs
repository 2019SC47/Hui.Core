using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.TMS.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/tms/consignments")]
public class TmsAdminController(ITmsAdminService service) : BaseApiController
{
    [HttpGet]
    public Task<ApiResponse<PageResult<TmsConsignmentDto>>> GetListAsync([FromQuery] TmsConsignmentQuery input) =>
        SuccessAsync(service.GetListAsync(GetOrgId(), input));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<TmsConsignmentDetailDto>>> GetAsync(Guid id) =>
        SuccessOrNotFound(await service.GetAsync(GetOrgId(), id));

    [HttpPost("save")]
    public Task<ApiResponse<TmsConsignmentResult>> SaveAsync(SaveTmsConsignmentInput input) =>
        SuccessAsync(service.SaveAsync(GetOrgId(), GetUserId(), input));

    [HttpPost("{id:guid}/tracks")]
    public Task<ApiResponse<TmsTrackResult>> AppendTrackAsync(Guid id, AppendTmsTrackInput input) =>
        SuccessAsync(service.AppendTrackAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("{id:guid}/pods")]
    public Task<ApiResponse<TmsConsignmentResult>> SavePodsAsync(Guid id, SaveTmsPodsInput input) =>
        SuccessAsync(service.SavePodsAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
