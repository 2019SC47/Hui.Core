using Hui.Core.HttpApi;
using Hui.Core.Paging;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hui.Core.HRM.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/hrm/me")]
public class HrmProfileController(IHrmProfileService service) : BaseApiController
{
    [HttpGet("profile")]
    public async Task<ActionResult<ApiResponse<HrmMyProfileDto>>> GetMyProfileAsync() =>
        SuccessOrNotFound(await service.GetMyProfileAsync(GetOrgId(), GetUserId()));

    [HttpGet("assignments")]
    public Task<ApiResponse<PageResult<HrmMyAssignmentDto>>> GetMyAssignmentsAsync([FromQuery] PageRequest input) =>
        SuccessAsync(service.GetMyAssignmentsAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("contracts")]
    public Task<ApiResponse<PageResult<HrmMyContractDto>>> GetMyContractsAsync([FromQuery] PageRequest input) =>
        SuccessAsync(service.GetMyContractsAsync(GetOrgId(), GetUserId(), input));

    [HttpGet("contracts/{id:guid}")]
    public async Task<ActionResult<ApiResponse<HrmMyContractDto>>> GetMyContractAsync(Guid id) =>
        SuccessOrNotFound(await service.GetMyContractAsync(GetOrgId(), GetUserId(), id));

    private Guid GetOrgId() => Guid.TryParse(User.FindFirst("OrgId")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();

    private Guid GetUserId() => Guid.TryParse(User.FindFirst("Uid")?.Value ?? User.FindFirst("sub")?.Value, out var id) && id != Guid.Empty
        ? id : throw new UnauthorizedAccessException();
}
