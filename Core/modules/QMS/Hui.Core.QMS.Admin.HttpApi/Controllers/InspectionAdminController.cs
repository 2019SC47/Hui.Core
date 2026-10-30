using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.QMS.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/qms")]
public sealed class InspectionAdminController(IInspectionAdminService service) : BaseApiController
{
    [HttpGet("inspection-items")]
    public Task<ApiResponse<PageResult<InspectionItemDto>>> GetItemsAsync([FromQuery] InspectionQuery input) =>
        SuccessAsync(service.GetItemsAsync(GetOrgId(), input));

    [HttpGet("inspection-items/{id:guid}")]
    public async Task<ActionResult<ApiResponse<InspectionItemDto>>> GetItemAsync(Guid id) =>
        SuccessOrNotFound(await service.GetItemAsync(GetOrgId(), id));

    [HttpPost("inspection-items/save")]
    public Task<ApiResponse<InspectionItemDto>> SaveItemAsync([FromBody] SaveInspectionItemInput input) =>
        SuccessAsync(service.SaveItemAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("inspection-plans")]
    public Task<ApiResponse<PageResult<InspectionPlanDto>>> GetPlansAsync([FromQuery] InspectionQuery input) =>
        SuccessAsync(service.GetPlansAsync(GetOrgId(), input));

    [HttpGet("inspection-plans/{id:guid}")]
    public async Task<ActionResult<ApiResponse<InspectionPlanDetailDto>>> GetPlanAsync(Guid id) =>
        SuccessOrNotFound(await service.GetPlanAsync(GetOrgId(), id));

    [HttpPost("inspection-plans/save")]
    public Task<ApiResponse<InspectionPlanDetailDto>> SavePlanAsync([FromBody] SaveInspectionPlanInput input) =>
        SuccessAsync(service.SavePlanAsync(GetOrgId(), GetUserId(), input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
