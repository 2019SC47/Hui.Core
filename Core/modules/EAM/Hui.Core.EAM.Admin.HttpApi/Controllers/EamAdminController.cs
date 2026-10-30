using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.EAM.Admin.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/admin/eam")]
public sealed class EamAdminController(IEamAdminService service) : BaseApiController
{
    [HttpGet("equipments")]
    public Task<ApiResponse<PageResult<EamEquipmentDto>>> GetEquipmentsAsync([FromQuery] EamEquipmentQuery input) =>
        SuccessAsync(service.GetEquipmentsAsync(GetOrgId(), input));

    [HttpPost("equipments/save")]
    public Task<ApiResponse<EamCommandResult>> SaveEquipmentAsync([FromBody] SaveEquipmentInput input) =>
        SuccessAsync(service.SaveEquipmentAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("inspections")]
    public Task<ApiResponse<PageResult<EamInspectionDto>>> GetInspectionsAsync([FromQuery] EamInspectionQuery input) =>
        SuccessAsync(service.GetInspectionsAsync(GetOrgId(), input));

    [HttpGet("inspections/{id:guid}")]
    public async Task<ActionResult<ApiResponse<EamInspectionDto>>> GetInspectionAsync(Guid id) =>
        SuccessOrNotFound(await service.GetInspectionAsync(GetOrgId(), id));

    [HttpPost("inspections/save")]
    public Task<ApiResponse<EamInspectionDto>> SaveInspectionAsync([FromBody] SaveInspectionInput input) =>
        SuccessAsync(service.SaveInspectionAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("repairs")]
    public Task<ApiResponse<PageResult<EamRepairDto>>> GetRepairsAsync([FromQuery] EamRepairQuery input) =>
        SuccessAsync(service.GetRepairsAsync(GetOrgId(), input));

    [HttpGet("repairs/{id:guid}")]
    public async Task<ActionResult<ApiResponse<EamRepairDto>>> GetRepairAsync(Guid id) =>
        SuccessOrNotFound(await service.GetRepairAsync(GetOrgId(), id));

    [HttpPost("repairs/save")]
    public Task<ApiResponse<EamRepairDto>> SaveRepairAsync([FromBody] SaveRepairInput input) =>
        SuccessAsync(service.SaveRepairAsync(GetOrgId(), GetUserId(), input));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
