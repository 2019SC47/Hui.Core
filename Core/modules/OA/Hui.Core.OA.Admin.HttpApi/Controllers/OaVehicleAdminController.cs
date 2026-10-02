using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.OA.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/oa")]
public class OaVehicleAdminController(OaVehicleAdminService service) : BaseApiController
{
    [HttpGet("vehicles")]
    public Task<ApiResponse<PageResult<OaVehicleAdminDto>>> GetVehiclesAsync([FromQuery] OaVehicleAdminQuery input) =>
        SuccessAsync(service.GetVehiclesAsync(GetOrgId(), input));

    [HttpPost("vehicles/save")]
    public Task<ApiResponse<Guid>> SaveVehicleAsync(SaveOaVehicleInput input) =>
        SuccessAsync(service.SaveVehicleAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("vehicle-requests")]
    public Task<ApiResponse<PageResult<OaVehicleRequestAdminDto>>> GetRequestsAsync([FromQuery] OaVehicleRequestAdminQuery input) =>
        SuccessAsync(service.GetRequestsAsync(GetOrgId(), input));

    [HttpPost("vehicle-requests/{id:guid}/dispatch")]
    public Task<ApiResponse<Guid>> DispatchAsync(Guid id, DispatchOaVehicleInput input) =>
        SuccessAsync(service.DispatchAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("vehicle-dispatches/{id:guid}/depart")]
    public Task<ApiResponse<object?>> DepartAsync(Guid id, DepartOaVehicleInput input) =>
        SuccessAsync(service.DepartAsync(GetOrgId(), GetUserId(), id, input));

    [HttpPost("vehicle-dispatches/{id:guid}/return")]
    public Task<ApiResponse<object?>> ReturnAsync(Guid id, ReturnOaVehicleInput input) =>
        SuccessAsync(service.ReturnAsync(GetOrgId(), GetUserId(), id, input));

    private Guid GetOrgId() => ParseClaim("OrgId");
    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) ? id : throw new UnauthorizedAccessException();
    private Guid ParseClaim(string type) => Guid.TryParse(User.FindFirst(type)?.Value, out var id) ? id : throw new UnauthorizedAccessException();
}
