using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.WMS.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/wms")]
public sealed class WmsAdminController(IWmsAdminService service) : BaseApiController
{
    [HttpGet("warehouses")]
    public Task<ApiResponse<List<WmsWarehouseOptionDto>>> GetWarehouseOptionsAsync([FromQuery] WmsWarehouseOptionQuery input) =>
        SuccessAsync(service.GetWarehouseOptionsAsync(GetOrgId(), input));

    [HttpGet("locations/zones")]
    public Task<ApiResponse<List<WmsLocationZoneDto>>> GetLocationZonesAsync([FromQuery] WmsLocationZoneQuery input) =>
        SuccessAsync(service.GetLocationZonesAsync(GetOrgId(), input));

    [HttpGet("locations")]
    public Task<ApiResponse<PageResult<WmsLocationDto>>> GetLocationsAsync([FromQuery] WmsLocationQuery input) =>
        SuccessAsync(service.GetLocationsAsync(GetOrgId(), input));

    [HttpGet("locations/available")]
    public Task<ApiResponse<PageResult<WmsLocationDto>>> GetAvailableLocationsAsync([FromQuery] WmsAvailableLocationQuery input) =>
        SuccessAsync(service.GetAvailableLocationsAsync(GetOrgId(), input));

    [HttpGet("locations/{id:guid}")]
    public async Task<ActionResult<ApiResponse<WmsLocationDto>>> GetLocationAsync(Guid id) =>
        SuccessOrNotFound(await service.GetLocationAsync(GetOrgId(), id));

    [HttpPost("locations/save")]
    public Task<ApiResponse<WmsLocationDto>> SaveLocationAsync([FromBody] SaveWmsLocationInput input) =>
        SuccessAsync(service.SaveLocationAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("putaway-tasks")]
    public Task<ApiResponse<PageResult<WmsPutawayTaskDto>>> GetPutawayTasksAsync([FromQuery] WmsPutawayTaskQuery input) =>
        SuccessAsync(service.GetPutawayTasksAsync(GetOrgId(), input));

    [HttpGet("putaway-tasks/{id:guid}")]
    public async Task<ActionResult<ApiResponse<WmsPutawayTaskDetailDto>>> GetPutawayTaskAsync(Guid id) =>
        SuccessOrNotFound(await service.GetPutawayTaskAsync(GetOrgId(), id));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
